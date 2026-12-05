import { dayKey, mistakeCostsHeart, recordAnswer } from "../lib/gamification";
import { addDays, dayRange, daysBetween } from "../lib/motivation/days";
import { earnGems, GEMS, lessonGems, quizGems, spendGems } from "../lib/motivation/gems";
import {
  applyQuestEvents,
  canOpenChest,
  CHEST_MAX,
  CHEST_MIN,
  chestReward,
  dailyQuests,
  emptyQuestState,
  openChest,
  QUEST_POOL,
  type QuestDef,
  type QuestEvent,
  questViews,
} from "../lib/motivation/quests";
import { buyFreeze, buyHeartsRefill, buyOutfit, FREEZE_COST, HEARTS_REFILL_COST, MAX_FREEZES } from "../lib/motivation/shop";
import {
  accuracyPercent,
  activeDaySet,
  addActiveDay,
  completedModulesCount,
  emptyLearningStats,
  formatStudyTime,
  lastDaysXp,
  monthCalendar,
  recordLearningAnswer,
  STUDY_FIRST_ANSWER_MS,
  STUDY_MAX_GAP_MS,
  studyIncrement,
} from "../lib/motivation/stats";
import {
  canRepair,
  repairCost,
  repairMsLeft,
  REPAIR_COST,
  REPAIR_WINDOW_MS,
  repairStreak,
  settleStreak,
  type StreakGuard,
} from "../lib/motivation/streakGuard";
import {
  dueAt,
  missedInterval,
  orderForTraining,
  pickTraining,
  type TrainingCandidate,
  trainingRewards,
} from "../lib/motivation/training";
import { evaluateTrophies, TIER_GEMS, tierReached, TROPHIES, type TrophyMetrics, trophyViews } from "../lib/motivation/trophies";
import { streakAlerts, trophyAlerts } from "../lib/alerts";
import { LOCAL_ONLY_PROGRESS_KEYS, migrateProgress, PROGRESS_VERSION } from "../store/progressMigrations";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** 3 décembre 2026, 10 h (heure locale). */
const at = (day: string, hour = 10) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour);
};

describe("gemmes", () => {
  it("gagne : leçon +2, parfaite +2, mini-jeu +2, quiz +10 la 1re fois", () => {
    expect(lessonGems(2)).toBe(2);
    expect(lessonGems(0)).toBe(4);
    expect(GEMS.game).toBe(2);
    expect(quizGems(true, false)).toBe(10);
    expect(quizGems(true, true)).toBe(2);
    expect(quizGems(false, false)).toBe(0);
  });

  it("ignore les gains négatifs ou invalides", () => {
    expect(earnGems(10, 5)).toBe(15);
    expect(earnGems(10, -50)).toBe(10);
    expect(earnGems(10, Number.NaN)).toBe(10);
  });

  it("ne passe jamais sous 0 : une dépense impossible ne change rien", () => {
    expect(spendGems(500, 200)).toEqual({ ok: true, balance: 300 });
    expect(spendGems(199, 200)).toEqual({ ok: false, balance: 199, reason: "insufficient" });
    expect(spendGems(200, 200)).toEqual({ ok: true, balance: 0 });
    expect(spendGems(-5, 0)).toEqual({ ok: true, balance: 0 });
  });

  it("boutique : gel 200 gemmes (2 max), recharge 350 gemmes hors Pro, tenue achetée une fois", () => {
    expect(buyFreeze(FREEZE_COST, 0)).toEqual({ ok: true, gems: 0, freezes: 1 });
    expect(buyFreeze(1000, MAX_FREEZES)).toEqual({ ok: false, reason: "max" });
    expect(buyFreeze(FREEZE_COST - 1, 0)).toEqual({ ok: false, reason: "insufficient" });
    expect(buyHeartsRefill(HEARTS_REFILL_COST, false)).toEqual({ ok: true, gems: 0, hearts: 5 });
    expect(buyHeartsRefill(1000, true)).toEqual({ ok: false, reason: "pro" });
    expect(buyHeartsRefill(349, false)).toEqual({ ok: false, reason: "insufficient" });
    expect(buyOutfit(300, [], "cap")).toEqual({ ok: true, gems: 0, owned: ["cap"] });
    expect(buyOutfit(5000, ["cap"], "cap")).toEqual({ ok: false, reason: "owned" });
    expect(buyOutfit(799, [], "crown")).toEqual({ ok: false, reason: "insufficient" });
  });
});

describe("quêtes du jour", () => {
  it("tirage déterministe : même date = mêmes quêtes, 3 types différents", () => {
    const a = dailyQuests("2026-12-03");
    expect(dailyQuests("2026-12-03")).toEqual(a);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((q) => q.kind)).size).toBe(3);
    for (const q of a) expect(QUEST_POOL).toContainEqual(q);
  });

  it("change d'un jour à l'autre (au moins une fois sur une semaine)", () => {
    const ids = dayRange("2026-12-01", "2026-12-07").map((d) => dailyQuests(d).map((q) => q.id).join("|"));
    expect(new Set(ids).size).toBeGreaterThan(1);
  });

  it("récompenses entre 4 et 8 gemmes", () => {
    for (const q of QUEST_POOL) {
      expect(q.reward).toBeGreaterThanOrEqual(4);
      expect(q.reward).toBeLessThanOrEqual(8);
    }
  });

  /** Événements qui font avancer une quête d'un pas. */
  const stepFor = (q: QuestDef): QuestEvent[] => {
    switch (q.kind) {
      case "lessons":
        return [{ type: "lesson", perfect: false }];
      case "perfectLesson":
        return [{ type: "lesson", perfect: true }];
      case "perfectGame":
        return [{ type: "game", perfect: true }];
      case "xp":
        return [{ type: "xp", amount: 10 }];
      case "review":
        return [{ type: "review" }];
      case "correct":
      case "combo":
        return [{ type: "answer", correct: true }];
    }
  };

  it("progression, récompense une seule fois, puis coffre", () => {
    const day = "2026-12-03";
    const quests = dailyQuests(day);
    let state = emptyQuestState();
    let gems = 0;
    let completed: string[] = [];
    for (let i = 0; i < 60; i++) {
      for (const q of quests) {
        const update = applyQuestEvents(state, stepFor(q), day);
        state = update.state;
        gems += update.gems;
        completed = [...completed, ...update.completed.map((c) => c.id)];
      }
    }
    expect(completed.sort()).toEqual(quests.map((q) => q.id).sort());
    expect(gems).toBe(quests.reduce((s, q) => s + q.reward, 0));
    expect(questViews(state, day).every((v) => v.done && v.progress === v.target)).toBe(true);
    expect(canOpenChest(state, day)).toBe(true);
    const chest = openChest(state, day);
    expect(chest?.gems).toBe(chestReward(day));
    expect(chest!.gems).toBeGreaterThanOrEqual(CHEST_MIN);
    expect(chest!.gems).toBeLessThanOrEqual(CHEST_MAX);
    expect(openChest(chest!.state, day)).toBeNull();
  });

  it("le combo repart à 0 après une erreur ; la progression garde le meilleur", () => {
    const combo = QUEST_POOL.find((q) => q.kind === "combo")!;
    // Un jour où la quête « d'affilée » est tirée.
    const comboDay = dayRange("2026-12-01", "2027-01-31").find((d) => dailyQuests(d).some((q) => q.id === combo.id))!;
    expect(comboDay).toBeDefined();
    let state = emptyQuestState();
    const answers: QuestEvent[] = [
      ...Array.from({ length: 6 }, () => ({ type: "answer", correct: true }) as const),
      { type: "answer", correct: false },
      ...Array.from({ length: 3 }, () => ({ type: "answer", correct: true }) as const),
    ];
    state = applyQuestEvents(state, answers, comboDay).state;
    expect(state.combo).toBe(3);
    expect(state.progress[combo.id]).toBe(6);
    const done = applyQuestEvents(state, Array.from({ length: 7 }, () => ({ type: "answer", correct: true }) as const), comboDay);
    expect(done.completed.map((q) => q.id)).toContain(combo.id);
  });

  it("un nouveau jour remet les quêtes à zéro", () => {
    const state = applyQuestEvents(emptyQuestState(), [{ type: "xp", amount: 100 }], "2026-12-03").state;
    const next = questViews(state, "2026-12-04");
    expect(next.every((v) => v.progress === 0)).toBe(true);
  });
});

describe("gel et réparation de série", () => {
  const guard = (lastDay: string, count: number, freezes: number): StreakGuard => ({
    streak: { count, lastDay },
    freezes,
    protectedDays: [],
    loss: null,
  });

  it("rien à faire si la dernière leçon date d'hier ou d'aujourd'hui", () => {
    expect(settleStreak(guard("2026-12-02", 5, 0), at("2026-12-03")).event).toBeNull();
    expect(settleStreak(guard("2026-12-03", 5, 0), at("2026-12-03")).event).toBeNull();
  });

  it("une journée manquée consomme un gel au lieu de casser la série", () => {
    const { guard: g, event } = settleStreak(guard("2026-12-01", 5, 1), at("2026-12-03"));
    expect(event).toEqual({ kind: "frozen", days: ["2026-12-02"], freezesLeft: 0 });
    expect(g.freezes).toBe(0);
    expect(g.streak).toEqual({ count: 5, lastDay: "2026-12-02" });
    expect(g.protectedDays).toEqual(["2026-12-02"]);
    // Idempotent : rien de plus au 2e passage.
    expect(settleStreak(g, at("2026-12-03", 20)).event).toBeNull();
  });

  it("deux jours manqués avec 2 gels : les deux sont consommés", () => {
    const { guard: g, event } = settleStreak(guard("2026-11-30", 9, 2), at("2026-12-03"));
    expect(event).toEqual({ kind: "frozen", days: ["2026-12-01", "2026-12-02"], freezesLeft: 0 });
    expect(g.streak).toEqual({ count: 9, lastDay: "2026-12-02" });
  });

  it("sans gel : la série est perdue (une seule fois)", () => {
    const { guard: g, event } = settleStreak(guard("2026-12-01", 12, 0), at("2026-12-03"));
    expect(event).toEqual({ kind: "lost", count: 12, brokeAt: at("2026-12-03", 0).getTime() });
    expect(g.loss).toEqual({ count: 12, lastDay: "2026-12-01", brokeAt: at("2026-12-03", 0).getTime() });
    expect(settleStreak(g, at("2026-12-03", 18)).event).toBeNull();
  });

  it("pas assez de gels pour tous les jours manqués : série perdue, gels gardés", () => {
    const { guard: g, event } = settleStreak(guard("2026-11-29", 4, 2), at("2026-12-03"));
    expect(event?.kind).toBe("lost");
    expect(g.freezes).toBe(2);
  });

  it("réparation possible 48 h après la perte, si la série faisait au moins 3 jours", () => {
    const lost = settleStreak(guard("2026-12-01", 12, 0), at("2026-12-03")).guard;
    const brokeAt = lost.loss!.brokeAt;
    expect(canRepair(lost.loss, brokeAt + REPAIR_WINDOW_MS - 1)).toBe(true);
    expect(canRepair(lost.loss, brokeAt + REPAIR_WINDOW_MS)).toBe(false);
    expect(repairMsLeft(lost.loss, brokeAt + HOUR)).toBe(REPAIR_WINDOW_MS - HOUR);
    const short = settleStreak(guard("2026-12-01", 2, 0), at("2026-12-03")).guard;
    expect(canRepair(short.loss, brokeAt + HOUR)).toBe(false);
    expect(repairCost(false)).toBe(REPAIR_COST);
    expect(repairCost(true)).toBe(0);
  });

  it("réparer reprend la série et protège les jours manqués", () => {
    const lost = settleStreak(guard("2026-12-01", 12, 0), at("2026-12-03")).guard;
    const repaired = repairStreak(lost, at("2026-12-03", 11))!;
    expect(repaired.streak).toEqual({ count: 12, lastDay: "2026-12-02" });
    expect(repaired.loss).toBeNull();
    expect(repaired.protectedDays).toEqual(["2026-12-02"]);
  });

  it("réparer après avoir rejoué aujourd'hui additionne les deux séries", () => {
    const lost = settleStreak(guard("2026-12-01", 12, 0), at("2026-12-03")).guard;
    const restarted: StreakGuard = { ...lost, streak: { count: 1, lastDay: "2026-12-03" } };
    const repaired = repairStreak(restarted, at("2026-12-03", 15))!;
    expect(repaired.streak).toEqual({ count: 13, lastDay: "2026-12-03" });
    expect(repaired.protectedDays).toEqual(["2026-12-02"]);
  });

  it("fenêtre fermée : pas de réparation", () => {
    const lost = settleStreak(guard("2026-12-01", 12, 0), at("2026-12-03")).guard;
    expect(repairStreak(lost, at("2026-12-05", 1))).toBeNull();
  });

  it("alertes : gel utilisé et série perdue", () => {
    const frozen = streakAlerts({ kind: "frozen", days: ["2026-12-02"], freezesLeft: 1 }, 0);
    expect(frozen[0]).toMatchObject({ kind: "streakFrozen", id: "freeze-2026-12-02" });
    expect(streakAlerts({ kind: "lost", count: 5, brokeAt: 42 }, 0)[0]).toMatchObject({ kind: "streakLost", id: "streak-lost-42" });
    expect(streakAlerts(null, 0)).toEqual([]);
  });
});

describe("trophées", () => {
  const zero = Object.fromEntries(TROPHIES.map((t) => [t.metric, 0])) as TrophyMetrics;

  it("au moins 93 paliers, ids uniques et seuils croissants", () => {
    expect(TROPHIES.reduce((n, t) => n + t.tiers.length, 0)).toBeGreaterThanOrEqual(93);
    expect(new Set(TROPHIES.map((t) => t.id)).size).toBe(TROPHIES.length);
    for (const t of TROPHIES) {
      expect(t.tiers.length).toBeLessThanOrEqual(4);
      expect(t.tiers.every((v, i) => i === 0 || v > t.tiers[i - 1])).toBe(true);
      expect(t.id).toMatch(/^[a-z0-9-]{1,40}$/);
    }
  });

  it("série : 3, 30, 100 jours (facile, moyen, difficile)", () => {
    const streak = TROPHIES.find((t) => t.id === "streak")!;
    expect(streak.tiers).toEqual([3, 30, 100]);
    expect(tierReached(streak, 2)).toBe(0);
    expect(tierReached(streak, 30)).toBe(2);
    expect(tierReached(streak, 365)).toBe(3);
  });

  it("31 familles à 3 paliers : 93 paliers", () => {
    expect(TROPHIES).toHaveLength(31);
    expect(TROPHIES.every((t) => t.tiers.length === 3)).toBe(true);
  });

  it("un ancien palier Diamant compte comme le dernier palier", () => {
    const streak = trophyViews({ streak: { tier: 4, at: 0 } }, { ...zero, streak: 120 }).find((v) => v.def.id === "streak")!;
    expect(streak).toMatchObject({ tier: 3, next: null, ratio: 1 });
  });

  it("débloque chaque palier une seule fois, même si plusieurs sont franchis d'un coup", () => {
    const first = evaluateTrophies({}, { ...zero, xp: 5200, streak: 3 }, 1000);
    expect(first.fresh.map((t) => `${t.id}:${t.tierIndex}`)).toEqual(["streak:0", "xp:0", "xp:1"]);
    expect(first.gems).toBe(TIER_GEMS[0] + TIER_GEMS[0] + TIER_GEMS[1]);
    const again = evaluateTrophies(first.unlocked, { ...zero, xp: 5200, streak: 3 }, 2000);
    expect(again.fresh).toEqual([]);
    expect(again.gems).toBe(0);
    expect(again.unlocked).toBe(first.unlocked);
    // Une métrique qui baisse (série perdue) ne retire rien et ne redonne rien.
    const lower = evaluateTrophies(first.unlocked, { ...zero, xp: 5200 }, 3000);
    expect(lower.fresh).toEqual([]);
    expect(lower.unlocked.streak.tier).toBe(1);
  });

  it("vue : prochain seuil et avancement", () => {
    const views = trophyViews({ xp: { tier: 1, at: 0 } }, { ...zero, xp: 2750 });
    const xp = views.find((v) => v.def.id === "xp")!;
    expect(xp.next).toBe(5000);
    expect(xp.ratio).toBeCloseTo(0.5);
  });

  it("alertes de trophée : une par palier, identifiants stables", () => {
    const alerts = trophyAlerts([{ id: "xp", tierIndex: 1, gems: 25 }], 0);
    expect(alerts[0]).toMatchObject({ id: "trophy-xp-1", kind: "trophy", path: "/trophies" });
  });
});

describe("statistiques", () => {
  it("XP des 7 derniers jours, du plus ancien à aujourd'hui", () => {
    const days = lastDaysXp({ "2026-12-03": 30, "2026-11-28": 12, "2026-11-20": 99 }, at("2026-12-03"));
    expect(days).toHaveLength(7);
    expect(days[0]).toMatchObject({ day: "2026-11-27", xp: 0, label: "V" });
    expect(days[1]).toMatchObject({ day: "2026-11-28", xp: 12 });
    expect(days[6]).toMatchObject({ day: "2026-12-03", xp: 30, isToday: true, label: "J" });
  });

  it("calendrier du mois : semaines du lundi, statuts", () => {
    const weeks = monthCalendar(at("2026-12-03"), new Set(["2026-12-01"]), new Set(["2026-12-02"]));
    const cells = weeks.flat();
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    // Décembre 2026 commence un mardi : une case vide avant.
    expect(cells[0].status).toBe("empty");
    const byDay = (d: string) => cells.find((c) => c.day === d)!.status;
    expect(byDay("2026-12-01")).toBe("active");
    expect(byDay("2026-12-02")).toBe("protected");
    expect(byDay("2026-12-03")).toBe("today");
    expect(byDay("2026-12-04")).toBe("future");
    expect(cells.filter((c) => c.day).length).toBe(31);
  });

  it("jours manqués après le 1er jour d'activité", () => {
    const cells = monthCalendar(at("2026-12-10"), new Set(["2026-12-03", "2026-12-05"]), new Set()).flat();
    const byDay = (d: string) => cells.find((c) => c.day === d)!.status;
    expect(byDay("2026-12-02")).toBe("empty");
    expect(byDay("2026-12-04")).toBe("missed");
  });

  it("précision du premier coup et temps estimé", () => {
    let stats = emptyLearningStats();
    const t0 = 1_000_000;
    stats = recordLearningAnswer(stats, { correct: true, firstTry: true }, t0);
    stats = recordLearningAnswer(stats, { correct: false, firstTry: true }, t0 + 15_000);
    stats = recordLearningAnswer(stats, { correct: true, firstTry: false }, t0 + 15_000 + 3 * 60_000);
    expect(accuracyPercent(stats)).toBe(50);
    expect(stats.studyMs).toBe(STUDY_FIRST_ANSWER_MS + 15_000 + STUDY_MAX_GAP_MS);
    expect(accuracyPercent(emptyLearningStats())).toBeNull();
    expect(studyIncrement(t0, t0 + 10 * 60_000)).toBe(STUDY_FIRST_ANSWER_MS);
    expect(formatStudyTime(45 * 60_000)).toBe("45 min");
    expect(formatStudyTime(135 * 60_000)).toBe("2 h 15");
    expect(formatStudyTime(120 * 60_000)).toBe("2 h");
  });

  it("jours actifs et modules terminés", () => {
    expect([...activeDaySet({ "2026-12-01": 10, "2026-12-02": 0 }, ["2026-10-01"])].sort()).toEqual(["2026-10-01", "2026-12-01"]);
    expect(addActiveDay(["2026-12-01"], "2026-12-01")).toEqual(["2026-12-01"]);
    expect(addActiveDay(["2026-12-02"], "2026-12-01")).toEqual(["2026-12-01", "2026-12-02"]);
    expect(completedModulesCount({ a: 1, b: 1, zzz: 1 }, ["a", "b", "c"])).toBe(2);
  });

  it("jours : écarts et plages, y compris au changement de mois", () => {
    expect(daysBetween("2026-11-30", "2026-12-02")).toBe(2);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(dayRange("2026-03-28", "2026-03-30")).toEqual(["2026-03-28", "2026-03-29", "2026-03-30"]);
    expect(dayKey(at("2026-03-29", 3))).toBe("2026-03-29");
  });
});

describe("entraînement libre (répétition espacée)", () => {
  const now = at("2026-12-03").getTime();

  it("plus un exercice est raté, plus il revient tôt", () => {
    expect(missedInterval(1)).toBe(24 * HOUR);
    expect(missedInterval(2)).toBe(12 * HOUR);
    expect(missedInterval(3)).toBe(6 * HOUR);
    expect(missedInterval(20)).toBe(HOUR);
  });

  it("ordre : échéance la plus ancienne, puis le plus raté", () => {
    const candidates: TrainingCandidate[] = [
      { id: "vu-recent", seenAt: now - HOUR },
      { id: "vu-ancien", seenAt: now - 10 * DAY },
      { id: "rate-1", seenAt: now - 2 * DAY, missed: { count: 1, lastMissedAt: now - 2 * HOUR } },
      { id: "rate-4", seenAt: now - 2 * DAY, missed: { count: 4, lastMissedAt: now - 2 * HOUR } },
      { id: "pratique", seenAt: now - 10 * DAY, practicedAt: now - DAY },
    ];
    expect(orderForTraining(candidates).map((c) => c.id)).toEqual(["vu-ancien", "rate-4", "rate-1", "vu-recent", "pratique"]);
    expect(pickTraining(candidates, 2).map((c) => c.id)).toEqual(["vu-ancien", "rate-4"]);
    expect(dueAt(candidates[4])).toBe(now - DAY + 7 * DAY);
  });

  it("à échéance égale, le plus raté passe devant (ordre stable)", () => {
    const a: TrainingCandidate = { id: "a", seenAt: 0, missed: { count: 2, lastMissedAt: now - 12 * HOUR } };
    const b: TrainingCandidate = { id: "b", seenAt: 0, missed: { count: 1, lastMissedAt: now - 24 * HOUR } };
    // a : 12 h après sa dernière erreur ; b : 24 h après. Tous deux dus maintenant.
    expect(dueAt(a)).toBe(dueAt(b));
    expect(orderForTraining([b, a]).map((c) => c.id)).toEqual(["a", "b"]);
  });

  it("récompenses réduites, sans vie ; erreurs gratuites", () => {
    expect(trainingRewards(5)).toEqual({ xp: 10, gems: 3, passed: true });
    expect(trainingRewards(2)).toEqual({ xp: 4, gems: 1, passed: false });
    expect(mistakeCostsHeart({ energyUntil: null, isPro: false }, "training", now)).toBe(false);
    expect(mistakeCostsHeart({ energyUntil: null, isPro: false }, "lesson", now)).toBe(true);
    const missed = { x: { count: 2, lastMissedAt: now } };
    expect(recordAnswer(missed, "x", true, "training", now)).toEqual({});
  });
});

describe("migration du store (v3 -> v4)", () => {
  it("ajoute les données de motivation sans toucher à la progression", () => {
    const v3 = {
      completedLessons: { "m01-l1": { completedAt: "2026-12-01T10:00:00.000Z", bestMistakes: 0 } },
      xp: 120,
      xpByDay: { "2026-12-01": 20, "2026-12-02": 0 },
      streak: { count: 6, lastDay: "2026-12-01" },
      reviewLog: { day: null, count: 0 },
      missedExercises: {},
    };
    const migrated = migrateProgress(v3, 3);
    expect(migrated.xp).toBe(120);
    expect(migrated.completedLessons).toEqual(v3.completedLessons);
    expect(migrated.gems).toBe(0);
    expect(migrated.streakFreezes).toBe(0);
    expect(migrated.learning.bestStreak).toBe(6);
    expect(migrated.activeDays).toEqual(["2026-12-01"]);
    expect(migrated.quests).toEqual(emptyQuestState());
    expect(migrated.trophies).toEqual({});
    expect(migrated.equippedOutfit).toBeNull();
    expect(PROGRESS_VERSION).toBe(5);
  });

  it("les données de motivation restent hors de la synchro", () => {
    expect(LOCAL_ONLY_PROGRESS_KEYS).toEqual(expect.arrayContaining(["gems", "streakFreezes", "trophies", "outfits", "quests"]));
  });
});

describe("places gratuites (v5) et accès aux écrans de jeu", () => {
  it("v4 -> v5 : au plus 3 modules gratuits gardés", () => {
    const migrated = migrateProgress({ startedModules: ["a", "b", "c", "d", "e"] }, 4);
    expect(migrated.startedModules).toEqual(["a", "b", "c"]);
  });
});
