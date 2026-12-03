// Recherche dans les modules : titre, description, thèmes du programme et titres des leçons.
// Insensible aux accents et à la casse.
import type { CurriculumModule, Module } from "../types/content";

export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[’']/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export type MatchField = "title" | "description" | "topic" | "lesson";

export interface SearchResult {
  module: Module;
  field: MatchField;
  /** Texte où le terme a été trouvé (affiché sous le titre). */
  excerpt: string;
  score: number;
}

interface IndexEntry {
  module: Module;
  fields: { field: MatchField; text: string; norm: string; weight: number }[];
}

export function buildSearchIndex(modules: readonly Module[], curriculum: readonly CurriculumModule[]): IndexEntry[] {
  const topicsById = new Map(curriculum.map((m) => [m.id, m.topics]));
  return modules.map((module) => {
    const raw: { field: MatchField; text: string; weight: number }[] = [
      { field: "title", text: module.title, weight: 100 },
      ...module.lessons.map((l) => ({ field: "lesson" as const, text: l.title, weight: 60 })),
      ...(topicsById.get(module.id) ?? []).map((t) => ({ field: "topic" as const, text: t, weight: 40 })),
      { field: "description", text: module.description, weight: 30 },
    ];
    return { module, fields: raw.map((f) => ({ ...f, norm: normalizeText(f.text) })) };
  });
}

/** Tous les mots de la requête doivent apparaître dans le module (dans un ou plusieurs champs). */
export function searchModules(index: readonly IndexEntry[], query: string): SearchResult[] {
  const words = normalizeText(query).split(" ").filter(Boolean);
  if (words.length === 0) return [];
  const results: SearchResult[] = [];
  for (const entry of index) {
    const allWordsFound = words.every((w) => entry.fields.some((f) => f.norm.includes(w)));
    if (!allWordsFound) continue;
    let best = entry.fields[0];
    let bestScore = -1;
    let score = 0;
    for (const f of entry.fields) {
      const s = scoreOf(f, words);
      if (s < 0) continue;
      score += s;
      if (s > bestScore) {
        best = f;
        bestScore = s;
      }
    }
    results.push({ module: entry.module, field: best.field, excerpt: best.text, score });
  }
  return results.sort((a, b) => b.score - a.score || a.module.order - b.module.order);
}

function scoreOf(f: IndexEntry["fields"][number], words: string[]): number {
  const hits = words.filter((w) => f.norm.includes(w)).length;
  if (hits === 0) return -1;
  return f.weight * hits + (words.some((w) => f.norm.startsWith(w) || f.norm.includes(` ${w}`)) ? 10 : 0);
}
