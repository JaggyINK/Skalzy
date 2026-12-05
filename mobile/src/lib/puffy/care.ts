// Soins de Puffy (règles pures) : le nourrir chaque jour, le câliner, jouer avec lui, et ses questions surprises.
// Rien ici ne touche au stockage ni au serveur.
// Repas et faim : jour de Paris, comme le serveur (spend_gems « puffy_food », un repas par jour de Paris) ;
// sinon un joueur des Antilles ou de la Réunion verrait un repas refusé sans comprendre pourquoi.
// Câlins, jeux et questions surprises : jour local (simples compteurs).
import { dayKey } from "../gamification";

const PARIS_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" });

/** Jour de Paris (AAAA-MM-JJ) d'un instant. */
export const parisDay = (now: Date): string => PARIS_DAY.format(now);

/** Prix d'un repas (gemmes), une fois par jour. Même valeur que price.puffy_food (migration 0011). */
export const FEED_COST = 5;
/** Câlins et parties comptés par jour (au-delà, Puffy réagit toujours mais ça ne compte plus). */
export const PETS_PER_DAY = 30;
export const PLAYS_PER_DAY = 10;
/** Questions surprises : au plus 2 par jour, espacées d'au moins 3 h. Bonne réponse : +2 gemmes. */
export const SURPRISES_PER_DAY = 2;
export const SURPRISE_GAP_MS = 3 * 60 * 60 * 1000;
export const SURPRISE_GEMS = 2;

export interface DailyCount {
  day: string | null;
  count: number;
}

export interface PuffyCare {
  /** Dernier jour où Puffy a mangé (null : jamais, il n'a pas encore faim). */
  lastFedDay: string | null;
  /** Premier jour suivi (avant tout repas, Puffy n'a pas faim le jour où on le découvre). */
  sinceDay: string | null;
  fedDays: number;
  fedStreak: number;
  bestFedStreak: number;
  pets: number;
  petsToday: DailyCount;
  plays: number;
  playsToday: DailyCount;
  surprisesToday: DailyCount;
  lastSurpriseAt: number | null;
  surprisesAnswered: number;
  surprisesCorrect: number;
}

export const emptyCare = (): PuffyCare => ({
  lastFedDay: null,
  sinceDay: null,
  fedDays: 0,
  fedStreak: 0,
  bestFedStreak: 0,
  pets: 0,
  petsToday: { day: null, count: 0 },
  plays: 0,
  playsToday: { day: null, count: 0 },
  surprisesToday: { day: null, count: 0 },
  lastSurpriseAt: null,
  surprisesAnswered: 0,
  surprisesCorrect: 0,
});

/** Rassasié (mangé aujourd'hui), a faim (dernier repas hier), affamé (avant-hier ou plus : petit malus). */
export type Hunger = "full" | "hungry" | "starving";

const dayNum = (day: string) => Math.round(Date.parse(`${day}T12:00:00Z`) / 86_400_000);

export function hungerOf(care: PuffyCare, now: Date): Hunger {
  const today = parisDay(now);
  if (care.lastFedDay === today) return "full";
  // Jamais nourri : le jour de la découverte compte comme un repas (pas de faim le premier jour).
  const ref = care.lastFedDay ?? care.sinceDay ?? today;
  const missed = dayNum(today) - dayNum(ref);
  if (care.lastFedDay === null && missed <= 0) return "full";
  return missed <= 1 ? "hungry" : "starving";
}

export const canFeed = (care: PuffyCare, now: Date) => care.lastFedDay !== parisDay(now);

/** Repas du jour : série de jours nourris (consécutifs) et total. Sans effet si déjà nourri aujourd'hui. */
export function feed(care: PuffyCare, now: Date): PuffyCare {
  const today = parisDay(now);
  if (care.lastFedDay === today) return care;
  const consecutive = care.lastFedDay !== null && dayNum(today) - dayNum(care.lastFedDay) === 1;
  const fedStreak = consecutive ? care.fedStreak + 1 : 1;
  return { ...care, lastFedDay: today, fedDays: care.fedDays + 1, fedStreak, bestFedStreak: Math.max(care.bestFedStreak, fedStreak) };
}

function bump(daily: DailyCount, today: string, max: number): { daily: DailyCount; counted: boolean } {
  const count = daily.day === today ? daily.count : 0;
  if (count >= max) return { daily: { day: today, count }, counted: false };
  return { daily: { day: today, count: count + 1 }, counted: true };
}

export function pet(care: PuffyCare, now: Date): PuffyCare {
  const { daily, counted } = bump(care.petsToday, dayKey(now), PETS_PER_DAY);
  return { ...care, petsToday: daily, pets: care.pets + (counted ? 1 : 0) };
}

export function play(care: PuffyCare, now: Date): PuffyCare {
  const { daily, counted } = bump(care.playsToday, dayKey(now), PLAYS_PER_DAY);
  return { ...care, playsToday: daily, plays: care.plays + (counted ? 1 : 0) };
}

/** Une question surprise peut-elle apparaître maintenant ? */
export function surpriseDue(care: PuffyCare, now: number): boolean {
  const today = dayKey(new Date(now));
  const used = care.surprisesToday.day === today ? care.surprisesToday.count : 0;
  if (used >= SURPRISES_PER_DAY) return false;
  return care.lastSurpriseAt === null || now - care.lastSurpriseAt >= SURPRISE_GAP_MS;
}

/** Question surprise montrée : comptée dès l'apparition (la fermer ne permet pas d'en obtenir une autre). */
export function surpriseShown(care: PuffyCare, now: number): { care: PuffyCare; index: number; day: string } {
  const today = dayKey(new Date(now));
  const used = care.surprisesToday.day === today ? care.surprisesToday.count : 0;
  return { care: { ...care, surprisesToday: { day: today, count: used + 1 }, lastSurpriseAt: now }, index: used + 1, day: today };
}

export function surpriseAnswered(care: PuffyCare, correct: boolean): PuffyCare {
  return { ...care, surprisesAnswered: care.surprisesAnswered + 1, surprisesCorrect: care.surprisesCorrect + (correct ? 1 : 0) };
}

/** Humeur affichée (texte de Puffy) selon la faim. */
export function moodLine(hunger: Hunger, petsToday: number): string {
  if (hunger === "starving") return "Puffy est affamé… Le coffre du jour reste fermé tant qu'il n'a pas mangé.";
  if (hunger === "hungry") return "Puffy a un petit creux. Un repas, et il retrouve toute sa forme !";
  return petsToday > 0 ? "Puffy est rassasié et ravi de tes câlins." : "Puffy est rassasié. Ouvre son aquarium pour lui faire un câlin !";
}
