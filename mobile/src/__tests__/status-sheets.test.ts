import { HEART_REGEN_MS, livesStatus, MAX_HEARTS, PERFECT_BONUS_XP, QUIZ_XP } from "../lib/gamification";
import { TRAINING_XP_PER_CORRECT } from "../lib/motivation/training";
import {
  dailyGoalProgress,
  unlimitedStatusLabel,
  formatLiveCountdown,
  heartSlots,
  heartsTimers,
  msUntilMidnight,
  reviewHint,
  streakSummary,
  unlimitedState,
  xpRules,
} from "../lib/statusSheets";
import { MODULES } from "../lib/content";

const HOUR = 3_600_000;
const NOW = new Date(2026, 11, 4, 14, 0, 0).getTime();

describe("comptes à rebours", () => {
  it("formatLiveCountdown : h:mm:ss sous 24 h, jours au-delà", () => {
    expect(formatLiveCountdown(3 * HOUR + 59 * 60_000 + 7_000)).toBe("3:59:07");
    expect(formatLiveCountdown(59_000)).toBe("0:59");
    expect(formatLiveCountdown(-5)).toBe("0:00");
    expect(formatLiveCountdown(6 * 24 * HOUR + 23 * HOUR + 12 * 60_000)).toBe("6 j 23 h 12 min");
  });

  it("msUntilMidnight : temps restant dans la journée locale", () => {
    expect(msUntilMidnight(new Date(2026, 11, 4, 22, 30))).toBe(90 * 60_000);
    expect(msUntilMidnight(new Date(2026, 11, 4, 0, 0))).toBe(24 * HOUR);
  });

  it("vies : prochaine vie et plein, qui avancent avec l'horloge", () => {
    const hearts = { count: 2, updatedAt: NOW - HOUR };
    expect(heartsTimers(hearts, NOW)).toEqual({ nextHeartMs: 3 * HOUR, fullInMs: 3 * HOUR + 2 * HEART_REGEN_MS });
    // Une seconde plus tard, les deux comptes baissent d'une seconde.
    expect(heartsTimers(hearts, NOW + 1000)).toEqual({ nextHeartMs: 3 * HOUR - 1000, fullInMs: 3 * HOUR + 2 * HEART_REGEN_MS - 1000 });
    // Après la recharge d'une vie, le compte repart pour 4 h.
    expect(heartsTimers(hearts, NOW + 3 * HOUR).nextHeartMs).toBe(HEART_REGEN_MS);
  });

  it("vies pleines ou au-dessus du plafond : pas de compte à rebours", () => {
    expect(heartsTimers({ count: MAX_HEARTS, updatedAt: NOW }, NOW)).toEqual({ nextHeartMs: null, fullInMs: null });
    expect(heartsTimers({ count: 12, updatedAt: NOW }, NOW)).toEqual({ nextHeartMs: null, fullInMs: null });
    expect(heartsTimers({ count: 4, updatedAt: NOW - HEART_REGEN_MS }, NOW)).toEqual({ nextHeartMs: null, fullInMs: null });
  });
});

describe("rangée de cœurs", () => {
  it("cœurs pleins puis brisés, surplus des packs à part", () => {
    expect(heartSlots(3)).toEqual({ slots: ["full", "full", "full", "empty", "empty"], extra: 0 });
    expect(heartSlots(0).slots.every((s) => s === "empty")).toBe(true);
    expect(heartSlots(17)).toEqual({ slots: Array(5).fill("full"), extra: 12 });
  });
});

describe("état illimité", () => {
  const hearts = { count: 1, updatedAt: NOW };
  it("Pro prioritaire sur les vies illimitées achetées", () => {
    const lives = livesStatus({ hearts, energyUntil: NOW + HOUR, isPro: true }, NOW);
    expect(unlimitedState(lives)).toEqual({ kind: "pro" });
    expect(unlimitedStatusLabel(lives)).toBe("Pro actif : vies illimitées");
  });

  it("vies illimitées : temps restant en direct", () => {
    const until = NOW + 5 * HOUR + 12 * 60_000;
    const lives = livesStatus({ hearts, energyUntil: until, isPro: false }, NOW);
    expect(unlimitedState(lives)).toEqual({ kind: "energy", msLeft: 5 * HOUR + 12 * 60_000, until });
    expect(unlimitedStatusLabel(lives)).toBe("Vies illimitées encore 5 h 12 min");
  });

  it("pack terminé ou absent : rien d'illimité", () => {
    expect(unlimitedState(livesStatus({ hearts, energyUntil: NOW - 1, isPro: false }, NOW))).toBeNull();
    expect(unlimitedStatusLabel(livesStatus({ hearts, energyUntil: null, isPro: false }, NOW))).toBe("Pas de vies illimitées");
  });
});

describe("révisions restantes", () => {
  it("indique combien il en reste aujourd'hui", () => {
    expect(reviewHint({ left: 3, enoughExercises: true, canEarn: true }, false)).toBe("Encore 3 vies à gagner en révision aujourd'hui.");
    expect(reviewHint({ left: 1, enoughExercises: true, canEarn: true }, false)).toBe("Encore 1 vie à gagner en révision aujourd'hui.");
  });

  it("explique pourquoi on ne gagne pas de vie", () => {
    expect(reviewHint({ left: 0, enoughExercises: true, canEarn: false }, false)).toContain("reviens demain");
    expect(reviewHint({ left: 2, enoughExercises: false, canEarn: false }, false)).toContain("Termine une leçon");
    expect(reviewHint({ left: 2, enoughExercises: true, canEarn: false }, true)).toContain("Tes vies sont pleines");
  });
});

describe("série : record et message de Puffy", () => {
  it("compte les jours pour battre le record", () => {
    const s = streakSummary({ streak: 9, best: 11, doneToday: true });
    expect(s.record).toBe(11);
    expect(s.daysToBeatRecord).toBe(3);
    expect(s.message).toBe("Plus que 3 jours pour battre ton record !");
    expect(s.pose).toBe("gonfle");
  });

  it("record en cours, journée à valider, série nulle ou perdue", () => {
    expect(streakSummary({ streak: 12, best: 12, doneToday: true }).message).toContain("C'est ton record");
    expect(streakSummary({ streak: 4, best: 2, doneToday: true }).record).toBe(4);
    expect(streakSummary({ streak: 4, best: 10, doneToday: false })).toMatchObject({ pose: "reflechit", message: expect.stringContaining("4 jours") });
    expect(streakSummary({ streak: 0, best: 5, doneToday: false }).message).toContain("lancer ta série");
    expect(streakSummary({ streak: 0, best: 5, doneToday: false, lost: true }).pose).toBe("degonfle");
  });
});

describe("barèmes d'XP", () => {
  it("reprend les constantes du code et le programme", () => {
    const rules = Object.fromEntries(xpRules(MODULES).map((r) => [r.id, r.value]));
    const lessonXp = MODULES.flatMap((m) => m.lessons.map((l) => l.xp));
    expect(rules.lesson).toBe(`${Math.min(...lessonXp)} à ${Math.max(...lessonXp)} XP`);
    expect(rules.perfect).toBe(`+${PERFECT_BONUS_XP} XP bonus`);
    expect(rules.quiz).toBe(`${QUIZ_XP} XP`);
    expect(rules.training).toBe(`${TRAINING_XP_PER_CORRECT} XP par bonne réponse`);
    expect(rules.quests).toContain("pas d'XP");
  });

  it("une seule valeur : pas de fourchette", () => {
    const rules = xpRules([{ lessons: [{ xp: 10 }, { xp: 10 }], games: [] }]);
    expect(rules.find((r) => r.id === "lesson")?.value).toBe("10 XP");
    expect(rules.find((r) => r.id === "game")).toBeUndefined();
  });

  it("objectif du jour : barre bornée", () => {
    expect(dailyGoalProgress(15, 30)).toMatchObject({ ratio: 0.5, done: false, label: "15 XP sur 30 aujourd'hui" });
    expect(dailyGoalProgress(45, 30)).toMatchObject({ ratio: 1, done: true });
  });
});
