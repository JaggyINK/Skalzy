import { act, renderHook } from "@testing-library/react-native";

import { useAskPuffy } from "../features/ask/useAskPuffy";
import { fallbackNote, getAskIndex, looksLikeQuestion, MIN_RELEVANT_SCORE } from "../lib/ask";
import { ASK_INSTRUCTIONS, ASK_SUGGESTIONS, buildAskPrompt, MAX_CONTEXT_CHARS, MAX_QUESTION_LENGTH } from "../lib/ask/prompt";
import { buildPassages, queryTerms, retrieve, sourcesOf, tokenize } from "../lib/ask/retrieve";
import { MODULES } from "../lib/content";
import { type AiAnswer, aiStatus, askOnDevice, type AiStatus } from "../services/ai";

jest.mock("../services/ai", () => ({ aiStatus: jest.fn(), askOnDevice: jest.fn() }));

const mockedStatus = aiStatus as jest.MockedFunction<typeof aiStatus>;
const mockedAsk = askOnDevice as jest.MockedFunction<typeof askOnDevice>;

const top = (q: string) => retrieve(getAskIndex(), q).filter((p) => p.score >= MIN_RELEVANT_SCORE);

describe("Demande à Puffy : recherche dans les cours", () => {
  it("indexe chaque carte d'explication de chaque leçon", () => {
    const cards = MODULES.reduce((n, m) => n + m.lessons.reduce((k, l) => k + l.cards.length, 0), 0);
    const passages = buildPassages(MODULES);
    expect(passages).toHaveLength(cards);
    expect(passages.length).toBeGreaterThan(500);
    // Texte brut : plus de markdown.
    expect(passages.some((p) => p.text.includes("**"))).toBe(false);
  });

  it("ignore accents, majuscules, pluriels et mots vides", () => {
    expect(tokenize("Les FOURNISSEURS fiables")).toEqual(tokenize("le fournisseur fiable"));
    expect(tokenize("Comment est-ce que je fais ?")).toEqual([]);
    expect(queryTerms("une pub")).toContain("publicit");
  });

  it.each([
    ["Comment trouver un bon fournisseur ?", /fournisseur/i],
    ["C'est quoi le ROAS ?", /ROAS/],
    ["c'est quoi un persona", /persona/i],
    ["c'est quoi l'UGC", /UGC/],
    ["Shopify ou WooCommerce ?", /plateforme/i],
  ])("« %s » trouve la bonne leçon en premier", (question, lesson) => {
    const [first] = top(question);
    expect(first).toBeDefined();
    expect(`${first.passage.lessonTitle} ${first.passage.title ?? ""}`).toMatch(lesson);
  });

  it("chaque suggestion affichée trouve au moins deux leçons", () => {
    for (const s of ASK_SUGGESTIONS) expect(sourcesOf(top(s)).length).toBeGreaterThanOrEqual(2);
  });

  it("au plus 5 passages, au plus 2 par leçon, sources sans doublon", () => {
    const found = retrieve(getAskIndex(), "budget publicité TikTok marge client");
    expect(found.length).toBeLessThanOrEqual(5);
    const perLesson = new Map<string, number>();
    for (const p of found) perLesson.set(p.passage.lessonId, (perLesson.get(p.passage.lessonId) ?? 0) + 1);
    expect(Math.max(...perLesson.values())).toBeLessThanOrEqual(2);
    const sources = sourcesOf(found);
    expect(new Set(sources.map((s) => s.lessonId)).size).toBe(sources.length);
  });

  it("rien pour une saisie sans rapport ou vide", () => {
    expect(top("xyzzy blorp quux")).toEqual([]);
    expect(top("   ")).toEqual([]);
  });
});

describe("Demande à Puffy : message au modèle", () => {
  it("numérote les extraits, garde la question et tient dans le budget", () => {
    const passages = retrieve(getAskIndex(), "fournisseur", { limit: 20, perLesson: 5 });
    const prompt = buildAskPrompt(`  Comment   trouver un fournisseur ?${" x".repeat(400)}`, passages);
    expect(prompt).toContain("[1] ");
    expect(prompt).toContain("Question de l'apprenant : Comment trouver un fournisseur ?");
    const extracts = prompt.slice(0, prompt.indexOf("Question de l'apprenant"));
    expect(extracts.length).toBeLessThan(MAX_CONTEXT_CHARS + 200);
    const question = prompt.slice(prompt.indexOf("Question de l'apprenant : ") + 26, prompt.indexOf("\n\nRéponds"));
    expect(question.length).toBeLessThanOrEqual(MAX_QUESTION_LENGTH);
  });

  it("consignes : français, tutoiement, uniquement les extraits, rien d'inventé", () => {
    expect(ASK_INSTRUCTIONS).toMatch(/français/);
    expect(ASK_INSTRUCTIONS).toMatch(/tutoyant/);
    expect(ASK_INSTRUCTIONS).toMatch(/uniquement à partir des extraits/);
    expect(ASK_INSTRUCTIONS).toMatch(/N'invente jamais/);
  });

  it("explique pourquoi Puffy ne rédige pas, sauf si le modèle est prêt", () => {
    const statuses: AiStatus[] = [
      "deviceNotEligible",
      "appleIntelligenceNotEnabled",
      "modelNotReady",
      "unsupportedLocale",
      "unsupportedOS",
      "unknown",
      "notInThisBuild",
    ];
    expect(fallbackNote("available")).toBeNull();
    for (const s of statuses) expect(fallbackNote(s)).toMatch(/tes cours/);
    expect(fallbackNote("appleIntelligenceNotEnabled")).toMatch(/Réglages/);
  });
});

describe("Demande à Puffy : déroulé d'une question", () => {
  beforeEach(() => {
    mockedStatus.mockReset();
    mockedAsk.mockReset();
  });

  async function askOnce(question: string) {
    const hook = await renderHook(() => useAskPuffy());
    await act(async () => {
      await hook.result.current.ask(question);
    });
    return hook.result.current.exchanges;
  }

  it("modèle prêt : réponse rédigée à partir des passages, avec les sources", async () => {
    mockedStatus.mockReturnValue("available");
    mockedAsk.mockResolvedValue({ status: "ok", text: "  Compare plusieurs **fournisseurs**.  " });
    const [e] = await askOnce("Comment trouver un bon fournisseur ?");
    expect(e).toMatchObject({ kind: "answer", thinking: false, answer: "Compare plusieurs **fournisseurs**." });
    expect(e.sources.length).toBeGreaterThan(0);
    const [instructions, prompt] = mockedAsk.mock.calls[0];
    expect(instructions).toBe(ASK_INSTRUCTIONS);
    expect(prompt).toContain(e.passages[0].passage.text.slice(0, 40));
  });

  it("pas de modèle (Expo Go, vieil iPhone…) : les passages et la raison, sans appel au modèle", async () => {
    mockedStatus.mockReturnValue("deviceNotEligible");
    const [e] = await askOnce("C'est quoi le ROAS ?");
    expect(e.kind).toBe("passages");
    expect(e.note).toBe(fallbackNote("deviceNotEligible"));
    expect(e.passages.length).toBeGreaterThan(0);
    expect(mockedAsk).not.toHaveBeenCalled();
  });

  it.each<[AiAnswer["status"], RegExp]>([
    ["guardrail", /préfère ne pas répondre/],
    ["failed", /pas réussi/],
    ["tooLong", /pas réussi/],
  ])("refus ou échec du modèle (%s) : retour aux passages", async (status, note) => {
    mockedStatus.mockReturnValue("available");
    mockedAsk.mockResolvedValue({ status } as AiAnswer);
    const [e] = await askOnce("C'est quoi le ROAS ?");
    expect(e.kind).toBe("passages");
    expect(e.note).toMatch(note);
  });

  it("rien dans les cours : pas d'appel au modèle", async () => {
    mockedStatus.mockReturnValue("available");
    const [e] = await askOnce("xyzzy blorp");
    expect(e.kind).toBe("noMatch");
    expect(mockedAsk).not.toHaveBeenCalled();
  });

  it("question vide : ignorée", async () => {
    expect(await askOnce("    ")).toEqual([]);
  });
});

describe("Explorer : proposer Puffy", () => {
  it("reconnaît une question", () => {
    expect(looksLikeQuestion("ROAS ?")).toBe(true);
    expect(looksLikeQuestion("comment trouver un fournisseur")).toBe(true);
    expect(looksLikeQuestion("TikTok")).toBe(false);
    expect(looksLikeQuestion("pub tiktok")).toBe(false);
  });
});
