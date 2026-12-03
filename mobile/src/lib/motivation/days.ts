// Calendrier sur des clés de jour locales « AAAA-MM-JJ » (insensible aux changements d'heure).
import { dayKey } from "../gamification";

const DAY_MS = 86_400_000;

/** « AAAA-MM-JJ » -> numéro de jour (compté en UTC sur les composantes, donc sans effet d'heure d'été). */
export function dayIndex(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

export function dayFromIndex(index: number): string {
  const date = new Date(index * DAY_MS);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(day: string, delta: number): string {
  return dayFromIndex(dayIndex(day) + delta);
}

/** Nombre de jours de `from` à `to` (to - from). */
export function daysBetween(from: string, to: string): number {
  return dayIndex(to) - dayIndex(from);
}

/** Minuit local du jour donné (ms). */
export function startOfDay(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d).getTime();
}

/** Jours de `from` à `to` inclus (vide si from > to). */
export function dayRange(from: string, to: string): string[] {
  const out: string[] = [];
  for (let i = dayIndex(from); i <= dayIndex(to); i++) out.push(dayFromIndex(i));
  return out;
}

export { dayKey };
