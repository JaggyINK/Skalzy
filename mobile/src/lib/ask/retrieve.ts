// « Demande à Puffy » : retrouve les passages des cours qui répondent à une question (BM25, hors ligne).
// Chaque carte d'explication d'une leçon est un passage. Rien ne quitte le téléphone.
import type { Module } from "../../types/content";
import { normalizeText } from "../search";

export interface Passage {
  /** `<lessonId>#<index de la carte>` */
  id: string;
  moduleId: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
  title?: string;
  /** Texte de la carte, sans le markdown léger. */
  text: string;
}

export interface ScoredPassage {
  passage: Passage;
  score: number;
}

/** Mots trop fréquents pour aider à départager les passages. */
const STOPWORDS = new Set(
  (
    "a ai alors as au aucun aussi autre aux avec avoir bon c ca ce ceci cela celle celles celui ces cet cette chaque comme comment " +
    "d dans de des dois doit donc du elle elles en encore est et etre eu faire fais fait faut il ils j je jusqu l la le les leur leurs " +
    "lui m ma mais me meme mes moi mon n ne ni nos notre nous on ou par pas peu peut peux plus pour pourquoi qu quand que quel quelle " +
    "quelles quels qui quoi s sa sans se ses si sinon son sont sous sur t ta te tes toi ton tous tout toute toutes tres tu un une vos " +
    "votre vous y veut dire explique expliquer moi difference entre bien"
  ).split(" "),
);

/** Variantes courantes ramenées au mot utilisé dans les cours (après normalisation et racinisation). */
const SYNONYMS: Record<string, string[]> = {
  pub: ["publicit"],
  pubs: ["publicit"],
  ads: ["publicit"],
  fournisseur: ["fournisseur", "sourcing"],
  supplier: ["fournisseur"],
  dropship: ["dropshipping"],
  appli: ["application"],
  app: ["application"],
  site: ["site", "boutique"],
  ia: ["ia", "intelligence"],
  argent: ["budget", "prix"],
  cout: ["cout", "budget", "prix"],
  combien: ["prix", "budget", "cout"],
  client: ["client", "persona"],
  vendre: ["vendre", "vente"],
};

/** Racinisation légère du français : pluriels et e final (fournisseurs → fournisseur, marges → marg). */
function stem(word: string): string {
  let w = word;
  if (w.length > 3 && /[sx]$/.test(w)) w = w.slice(0, -1);
  if (w.length > 4 && w.endsWith("e")) w = w.slice(0, -1);
  if (w.length > 6 && w.endsWith("ment")) w = w.slice(0, -4);
  return w;
}

export function tokenize(text: string): string[] {
  return normalizeText(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map(stem);
}

/** Termes de la requête : ses mots, plus leurs variantes connues. */
export function queryTerms(query: string): string[] {
  const words = normalizeText(query)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1 && !STOPWORDS.has(w));
  const terms = new Set<string>();
  for (const w of words) {
    terms.add(stem(w));
    for (const s of SYNONYMS[w] ?? SYNONYMS[stem(w)] ?? []) terms.add(stem(s));
  }
  return [...terms];
}

function plain(markdown: string): string {
  return markdown
    .replace(/\*\*/g, "")
    .replace(/^- /gm, "• ")
    .trim();
}

export function buildPassages(modules: readonly Module[]): Passage[] {
  return modules.flatMap((m) =>
    m.lessons.flatMap((l) =>
      l.cards.map((card, i) => ({
        id: `${l.id}#${i}`,
        moduleId: m.id,
        moduleTitle: m.title,
        lessonId: l.id,
        lessonTitle: l.title,
        title: card.title,
        text: plain(card.body),
      })),
    ),
  );
}

const K1 = 1.2;
const B = 0.75;

interface IndexedPassage {
  passage: Passage;
  tf: Map<string, number>;
  length: number;
}

export interface AskIndex {
  docs: IndexedPassage[];
  idf: Map<string, number>;
  avgLength: number;
}

/** Index BM25 : titres de leçon et de carte comptent double, le titre du module une fois, le texte une fois. */
export function buildAskIndex(passages: readonly Passage[]): AskIndex {
  const df = new Map<string, number>();
  const docs = passages.map((passage) => {
    const tokens = [
      ...tokenize(passage.lessonTitle),
      ...tokenize(passage.lessonTitle),
      ...tokenize(passage.title ?? ""),
      ...tokenize(passage.title ?? ""),
      ...tokenize(passage.moduleTitle),
      ...tokenize(passage.text),
    ];
    const tf = new Map<string, number>();
    for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
    for (const t of tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
    return { passage, tf, length: tokens.length };
  });
  const n = docs.length;
  const idf = new Map<string, number>();
  for (const [t, f] of df) idf.set(t, Math.log(1 + (n - f + 0.5) / (f + 0.5)));
  const avgLength = docs.reduce((s, d) => s + d.length, 0) / Math.max(n, 1);
  return { docs, idf, avgLength };
}

export interface RetrieveOptions {
  /** Nombre de passages gardés (5 par défaut : tient dans la fenêtre du modèle d'Apple). */
  limit?: number;
  /** Au plus N passages d'une même leçon, pour varier les sources. */
  perLesson?: number;
}

/** Meilleurs passages pour la question, du plus pertinent au moins pertinent. Vide si aucun mot ne correspond. */
export function retrieve(index: AskIndex, query: string, { limit = 5, perLesson = 2 }: RetrieveOptions = {}): ScoredPassage[] {
  const terms = queryTerms(query);
  if (terms.length === 0) return [];
  const scored: ScoredPassage[] = [];
  for (const doc of index.docs) {
    let score = 0;
    let matched = 0;
    for (const t of terms) {
      const f = doc.tf.get(t);
      if (!f) continue;
      matched++;
      const idf = index.idf.get(t) ?? 0;
      score += (idf * f * (K1 + 1)) / (f + K1 * (1 - B + (B * doc.length) / index.avgLength));
    }
    // Bonus aux passages qui couvrent plusieurs mots de la question.
    if (score > 0) scored.push({ passage: doc.passage, score: score * (1 + 0.3 * (matched - 1)) });
  }
  scored.sort((a, b) => b.score - a.score);

  const perLessonCount = new Map<string, number>();
  const out: ScoredPassage[] = [];
  for (const s of scored) {
    const count = perLessonCount.get(s.passage.lessonId) ?? 0;
    if (count >= perLesson) continue;
    perLessonCount.set(s.passage.lessonId, count + 1);
    out.push(s);
    if (out.length >= limit) break;
  }
  return out;
}

export interface LessonSource {
  moduleId: string;
  moduleTitle: string;
  lessonId: string;
  lessonTitle: string;
}

/** Leçons citées, dans l'ordre de pertinence, sans doublon. */
export function sourcesOf(passages: readonly ScoredPassage[], limit = 3): LessonSource[] {
  const seen = new Set<string>();
  const out: LessonSource[] = [];
  for (const { passage: p } of passages) {
    if (seen.has(p.lessonId)) continue;
    seen.add(p.lessonId);
    out.push({ moduleId: p.moduleId, moduleTitle: p.moduleTitle, lessonId: p.lessonId, lessonTitle: p.lessonTitle });
    if (out.length >= limit) break;
  }
  return out;
}
