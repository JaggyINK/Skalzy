import type { AiStatus } from "../../services/ai";
import { MODULES } from "../content";
import { type AskIndex, buildAskIndex, buildPassages } from "./retrieve";

let cached: AskIndex | null = null;

/** Index des cours, construit à la première question (environ 800 passages, quelques dizaines de ms). */
export function getAskIndex(): AskIndex {
  cached ??= buildAskIndex(buildPassages(MODULES));
  return cached;
}

/** Sous ce score, les passages trouvés ne parlent pas vraiment de la question. */
export const MIN_RELEVANT_SCORE = 3;

/**
 * Pourquoi Puffy ne rédige pas de réponse (il montre alors les passages des cours).
 * null : le modèle est prêt.
 */
export function fallbackNote(status: AiStatus): string | null {
  switch (status) {
    case "available":
      return null;
    case "appleIntelligenceNotEnabled":
      return "Active Apple Intelligence dans Réglages pour que Puffy rédige ses réponses. En attendant, voici ce que disent tes cours.";
    case "modelNotReady":
      return "Le modèle d'Apple se télécharge encore sur ton iPhone. En attendant, voici ce que disent tes cours.";
    case "deviceNotEligible":
      return "Les réponses rédigées demandent un iPhone compatible Apple Intelligence. Voici ce que disent tes cours.";
    case "unsupportedOS":
      return "Les réponses rédigées demandent iOS 26 ou plus récent. Voici ce que disent tes cours.";
    case "unsupportedLocale":
      return "Le modèle d'Apple n'est pas disponible en français sur ton iPhone. Voici ce que disent tes cours.";
    case "notInThisBuild":
    case "unknown":
      return "Voici ce que disent tes cours sur le sujet.";
  }
}

/** Une saisie qui ressemble à une question (point d'interrogation ou au moins 4 mots). */
export function looksLikeQuestion(text: string): boolean {
  const t = text.trim();
  return t.includes("?") || t.split(/\s+/).filter(Boolean).length >= 4;
}
