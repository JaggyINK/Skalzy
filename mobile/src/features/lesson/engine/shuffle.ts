export type Rng = () => number;

/** Mélange de Fisher-Yates, sans modifier le tableau d'origine. */
export function shuffle<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function sameSequence<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((value, i) => value === b[i]);
}

/**
 * Mélange en garantissant que le résultat n'est pas dans l'ordre d'origine
 * (quand c'est possible : au moins deux valeurs différentes).
 */
export function shuffleNotInOrder<T>(items: readonly T[], rng: Rng = Math.random): T[] {
  if (new Set(items).size < 2) return items.slice();
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = shuffle(items, rng);
    if (!sameSequence(candidate, items)) return candidate;
  }
  // Repli déterministe : rotation d'un cran, forcément différente de l'original.
  const rotated = [...items.slice(1), items[0]];
  return sameSequence(rotated, items) ? items.slice().reverse() : rotated;
}

/** Déplace l'élément `from` à la position `to` (bornée), sans modifier le tableau d'origine. */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  const out = items.slice();
  if (from < 0 || from >= out.length) return out;
  const target = Math.min(out.length - 1, Math.max(0, to));
  const [item] = out.splice(from, 1);
  out.splice(target, 0, item);
  return out;
}
