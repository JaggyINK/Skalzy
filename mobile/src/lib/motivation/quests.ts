// Quêtes du jour : 3 quêtes tirées chaque jour de façon déterministe (graine = date), progression,
// récompense en gemmes à la complétion et coffre bonus quand les 3 sont faites. Règles pures.
import type { IconName } from "../../icons/icons.generated";

export type QuestKind = "lessons" | "xp" | "perfectGame" | "perfectLesson" | "combo" | "review" | "correct";

export interface QuestDef {
  id: string;
  kind: QuestKind;
  title: string;
  icon: IconName;
  target: number;
  reward: number;
}

/** Réserve de quêtes : on n'en tire jamais deux du même type le même jour. */
export const QUEST_POOL: readonly QuestDef[] = [
  { id: "lessons-2", kind: "lessons", title: "Termine 2 leçons", icon: "books", target: 2, reward: 10 },
  { id: "lessons-3", kind: "lessons", title: "Termine 3 leçons", icon: "books", target: 3, reward: 15 },
  { id: "xp-30", kind: "xp", title: "Gagne 30 XP", icon: "bolt", target: 30, reward: 10 },
  { id: "xp-50", kind: "xp", title: "Gagne 50 XP", icon: "bolt", target: 50, reward: 15 },
  { id: "perfect-game", kind: "perfectGame", title: "Fais un mini-jeu sans erreur", icon: "controller", target: 1, reward: 15 },
  { id: "perfect-lesson", kind: "perfectLesson", title: "Termine une leçon sans faute", icon: "sparkles", target: 1, reward: 15 },
  { id: "combo-10", kind: "combo", title: "Réussis 10 exercices d'affilée", icon: "target", target: 10, reward: 20 },
  { id: "review-1", kind: "review", title: "Fais une révision ou un entraînement", icon: "refresh", target: 1, reward: 10 },
  { id: "correct-15", kind: "correct", title: "Donne 15 bonnes réponses", icon: "check", target: 15, reward: 10 },
];

export const QUESTS_PER_DAY = 3;
export const CHEST_MIN = 15;
export const CHEST_MAX = 30;

export type QuestEvent =
  | { type: "lesson"; perfect: boolean }
  | { type: "game"; perfect: boolean }
  | { type: "xp"; amount: number }
  | { type: "answer"; correct: boolean }
  | { type: "review" };

export interface QuestState {
  /** Jour des quêtes en cours (dayKey) ; une autre date = nouvelles quêtes. */
  day: string | null;
  progress: Record<string, number>;
  /** Quêtes déjà récompensées aujourd'hui. */
  rewarded: string[];
  chestOpened: boolean;
  /** Bonnes réponses d'affilée (toutes sessions confondues, remis à zéro chaque jour). */
  combo: number;
}

export const emptyQuestState = (): QuestState => ({ day: null, progress: {}, rewarded: [], chestOpened: false, combo: 0 });

/** Graine 32 bits d'une chaîne (FNV-1a). */
export function hashSeed(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Générateur pseudo-aléatoire reproductible (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Les 3 quêtes d'un jour : toujours les mêmes pour une date donnée, de 3 types différents. */
export function dailyQuests(day: string, pool: readonly QuestDef[] = QUEST_POOL): QuestDef[] {
  const random = seededRandom(hashSeed(`skalzy-quests-${day}`));
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  const picked: QuestDef[] = [];
  for (const quest of shuffled) {
    if (picked.length === QUESTS_PER_DAY) break;
    if (!picked.some((q) => q.kind === quest.kind)) picked.push(quest);
  }
  return picked;
}

/** État ramené au jour donné (nouvelles quêtes à zéro si la date a changé). */
export function questStateFor(state: QuestState, day: string): QuestState {
  return state.day === day ? state : { ...emptyQuestState(), day };
}

function increment(quest: QuestDef, event: QuestEvent, combo: number, current: number): number {
  switch (quest.kind) {
    case "lessons":
      return event.type === "lesson" ? current + 1 : current;
    case "perfectLesson":
      return event.type === "lesson" && event.perfect ? current + 1 : current;
    case "perfectGame":
      return event.type === "game" && event.perfect ? current + 1 : current;
    case "xp":
      return event.type === "xp" ? current + Math.max(0, Math.floor(event.amount)) : current;
    case "review":
      return event.type === "review" ? current + 1 : current;
    case "correct":
      return event.type === "answer" && event.correct ? current + 1 : current;
    case "combo":
      return event.type === "answer" ? Math.max(current, combo) : current;
  }
}

export interface QuestUpdate {
  state: QuestState;
  /** Quêtes terminées par ces événements (récompensées une seule fois). */
  completed: QuestDef[];
  gems: number;
}

/** Applique des événements aux quêtes du jour. */
export function applyQuestEvents(state: QuestState, events: readonly QuestEvent[], day: string): QuestUpdate {
  const quests = dailyQuests(day);
  let next = questStateFor(state, day);
  const progress = { ...next.progress };
  let combo = next.combo;
  for (const event of events) {
    if (event.type === "answer") combo = event.correct ? combo + 1 : 0;
    for (const quest of quests) {
      const current = progress[quest.id] ?? 0;
      progress[quest.id] = Math.min(quest.target, increment(quest, event, combo, current));
    }
  }
  const completed = quests.filter((q) => (progress[q.id] ?? 0) >= q.target && !next.rewarded.includes(q.id));
  next = { ...next, progress, combo, rewarded: [...next.rewarded, ...completed.map((q) => q.id)] };
  return { state: next, completed, gems: completed.reduce((sum, q) => sum + q.reward, 0) };
}

export interface QuestView extends QuestDef {
  progress: number;
  done: boolean;
}

export function questViews(state: QuestState, day: string): QuestView[] {
  const current = questStateFor(state, day);
  return dailyQuests(day).map((q) => {
    const progress = Math.min(q.target, current.progress[q.id] ?? 0);
    return { ...q, progress, done: progress >= q.target };
  });
}

/** Gemmes du coffre du jour (déterministes, entre CHEST_MIN et CHEST_MAX). */
export function chestReward(day: string): number {
  const random = seededRandom(hashSeed(`skalzy-chest-${day}`));
  return CHEST_MIN + Math.floor(random() * (CHEST_MAX - CHEST_MIN + 1));
}

export function canOpenChest(state: QuestState, day: string): boolean {
  const current = questStateFor(state, day);
  return !current.chestOpened && dailyQuests(day).every((q) => current.rewarded.includes(q.id));
}

export function openChest(state: QuestState, day: string): { state: QuestState; gems: number } | null {
  if (!canOpenChest(state, day)) return null;
  return { state: { ...questStateFor(state, day), chestOpened: true }, gems: chestReward(day) };
}
