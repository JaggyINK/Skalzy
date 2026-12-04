import { useCallback, useEffect, useRef, useState } from "react";

import { fallbackNote, getAskIndex, MIN_RELEVANT_SCORE } from "../../lib/ask";
import { ASK_INSTRUCTIONS, buildAskPrompt, cleanQuestion } from "../../lib/ask/prompt";
import { type LessonSource, retrieve, type ScoredPassage, sourcesOf } from "../../lib/ask/retrieve";
import { aiStatus, askOnDevice } from "../../services/ai";

/**
 * - answer : réponse rédigée par le modèle d'Apple, avec ses sources ;
 * - passages : pas de modèle (ou il a refusé / échoué) : les passages des cours, avec la raison ;
 * - noMatch : rien dans les cours ne parle de la question.
 */
export type ExchangeKind = "answer" | "passages" | "noMatch";

export interface Exchange {
  id: number;
  question: string;
  thinking: boolean;
  kind?: ExchangeKind;
  answer?: string;
  note?: string | null;
  passages: ScoredPassage[];
  sources: LessonSource[];
}

const NOTE_GUARDRAIL = "Puffy préfère ne pas répondre à cette question. Voici ce que disent tes cours.";
const NOTE_FAILED = "Puffy n'a pas réussi à rédiger de réponse cette fois. Voici ce que disent tes cours.";

/** Questions-réponses de la session (non enregistrées) : une question = une recherche + une session neuve du modèle. */
export function useAskPuffy() {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const nextId = useRef(1);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const update = useCallback((id: number, patch: Partial<Exchange>) => {
    if (!mounted.current) return;
    setExchanges((list) => list.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  }, []);

  const busy = exchanges.some((e) => e.thinking);

  const ask = useCallback(
    async (raw: string) => {
      const question = cleanQuestion(raw);
      if (!question) return;
      const id = nextId.current++;
      const passages = retrieve(getAskIndex(), question).filter((p) => p.score >= MIN_RELEVANT_SCORE);
      const sources = sourcesOf(passages);
      const base: Exchange = { id, question, thinking: false, passages, sources };

      if (passages.length === 0) {
        setExchanges((list) => [...list, { ...base, kind: "noMatch" }]);
        return;
      }
      const status = aiStatus();
      const note = fallbackNote(status);
      if (note !== null) {
        setExchanges((list) => [...list, { ...base, kind: "passages", note }]);
        return;
      }

      setExchanges((list) => [...list, { ...base, thinking: true }]);
      const result = await askOnDevice(ASK_INSTRUCTIONS, buildAskPrompt(question, passages));
      if (result.status === "ok") update(id, { thinking: false, kind: "answer", answer: result.text.trim() });
      else update(id, { thinking: false, kind: "passages", note: result.status === "guardrail" ? NOTE_GUARDRAIL : NOTE_FAILED });
    },
    [update],
  );

  return { exchanges, ask, busy };
}
