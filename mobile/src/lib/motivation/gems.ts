// Gemmes : monnaie virtuelle sans valeur en argent réel, gagnée en jouant ou achetée en packs (achats intégrés).
// Règles pures : le solde ne passe jamais sous 0, une dépense impossible ne change rien.

export const GEMS = {
  lesson: 5,
  perfectLessonBonus: 5,
  game: 5,
  /** Quiz final réussi la première fois (badge). Les réussites suivantes valent une leçon. */
  quizFirstPass: 20,
  quizReplay: 5,
} as const;

export type SpendResult = { ok: true; balance: number } | { ok: false; balance: number; reason: "insufficient" };

const whole = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

/** Ajoute des gemmes (montant négatif ou invalide ignoré). */
export function earnGems(balance: number, amount: number): number {
  return whole(balance) + whole(amount);
}

/** Dépense des gemmes : refusée (solde inchangé) si le solde ne suffit pas. */
export function spendGems(balance: number, cost: number): SpendResult {
  const current = whole(balance);
  const price = whole(cost);
  if (price > current) return { ok: false, balance: current, reason: "insufficient" };
  return { ok: true, balance: current - price };
}

export function lessonGems(mistakes: number): number {
  return GEMS.lesson + (mistakes === 0 ? GEMS.perfectLessonBonus : 0);
}

export function gameGems(): number {
  return GEMS.game;
}

export function quizGems(passed: boolean, alreadyPassed: boolean): number {
  if (!passed) return 0;
  return alreadyPassed ? GEMS.quizReplay : GEMS.quizFirstPass;
}

/** « 1 250 » (espace fine insécable des milliers). */
export function formatGems(n: number): string {
  return whole(n).toLocaleString("fr-FR");
}
