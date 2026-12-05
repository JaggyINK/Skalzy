import { createSession, currentStep, firstTryScore, isFinished, sessionReducer } from "../features/lesson/engine/session";
import {
  addHearts,
  applyReviewResult,
  countReviewAttempt,
  canEarnReviewHeart,
  ENERGY_24H_MS,
  ENERGY_7D_MS,
  extendEnergy,
  formatCountdown,
  formatDuration,
  HEART_REGEN_MS,
  livesStatus,
  loseHeart,
  MAX_HEARTS,
  mistakeCostsHeart,
  normalizeHearts,
  pickReviewExercises,
  recordAnswer,
  REVIEW_DAILY_LIMIT,
  type ReviewLog,
  reviewsLeftToday,
} from "../lib/gamification";
import { buildReview, seenExercises } from "../lib/review";
import { MODULES } from "../lib/content";
import { CONSUMABLES, createMockPurchases, getConsumable, isGemsPack, isLivesPack } from "../services/purchases";
import type { Exercise } from "../types/content";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const T0 = new Date("2026-12-03T08:00:00").getTime();
const noLog: ReviewLog = { day: null, count: 0 };

describe("vies : recharge naturelle", () => {
  it("1 vie toutes les 4 h", () => {
    expect(HEART_REGEN_MS).toBe(4 * HOUR);
    const h = { count: 0, updatedAt: T0 };
    expect(normalizeHearts(h, T0 + 4 * HOUR - 1).count).toBe(0);
    expect(normalizeHearts(h, T0 + 4 * HOUR).count).toBe(1);
    expect(normalizeHearts(h, T0 + 9 * HOUR).count).toBe(2);
  });

  it("reste juste après une longue absence et ne dépasse jamais 5", () => {
    const h = { count: 1, updatedAt: T0 };
    expect(normalizeHearts(h, T0 + 30 * DAY)).toEqual({ count: MAX_HEARTS, updatedAt: T0 + 30 * DAY });
    // 0 -> 5 en 20 h exactement.
    expect(normalizeHearts({ count: 0, updatedAt: T0 }, T0 + 20 * HOUR - 1).count).toBe(4);
    expect(normalizeHearts({ count: 0, updatedAt: T0 }, T0 + 20 * HOUR).count).toBe(5);
  });

  it("garde le reste de la période en cours (calcul par étapes = calcul d'un coup)", () => {
    const start = { count: 0, updatedAt: T0 };
    let stepwise = start;
    for (let t = T0; t <= T0 + 13 * HOUR; t += 17 * 60 * 1000) stepwise = normalizeHearts(stepwise, t);
    const end = T0 + 13 * HOUR;
    expect(normalizeHearts(stepwise, end)).toEqual(normalizeHearts(start, end));
    expect(normalizeHearts(start, end)).toEqual({ count: 3, updatedAt: T0 + 12 * HOUR });
  });

  it("une erreur coûte 1 vie ; la recharge démarre en repassant sous 5", () => {
    let h = { count: MAX_HEARTS, updatedAt: 0 };
    h = loseHeart(h, T0);
    expect(h).toEqual({ count: 4, updatedAt: T0 });
    expect(loseHeart({ count: 0, updatedAt: T0 }, T0 + 1).count).toBe(0);
    expect(livesStatus({ hearts: h, energyUntil: null, isPro: false }, T0 + HOUR).nextHeartMs).toBe(3 * HOUR);
  });
});

describe("vies : packs", () => {
  it("un pack peut faire dépasser 5 (2 + 15 = 17)", () => {
    const h = addHearts({ count: 2, updatedAt: T0 }, 15, T0 + HOUR);
    expect(h.count).toBe(17);
    expect(addHearts({ count: 0, updatedAt: T0 }, 5, T0).count).toBe(5);
  });

  it("au-dessus de 5, la recharge est en pause ; elle repart sous 5", () => {
    let h = addHearts({ count: 2, updatedAt: T0 }, 15, T0);
    expect(normalizeHearts(h, T0 + 10 * DAY).count).toBe(17);
    expect(livesStatus({ hearts: h, energyUntil: null, isPro: false }, T0 + DAY).nextHeartMs).toBeNull();
    for (let i = 0; i < 13; i++) h = loseHeart(h, T0 + DAY);
    expect(h).toEqual({ count: 4, updatedAt: T0 + DAY });
    expect(normalizeHearts(h, T0 + DAY + 4 * HOUR).count).toBe(5);
    expect(normalizeHearts(h, T0 + 3 * DAY).count).toBe(5);
  });

  it("un pack sous le plafond garde la recharge en cours", () => {
    const h = addHearts({ count: 0, updatedAt: T0 }, 3, T0 + HOUR);
    expect(h).toEqual({ count: 3, updatedAt: T0 });
    expect(normalizeHearts(h, T0 + 4 * HOUR).count).toBe(4);
  });
});

describe("vies illimitées (packs 24 h / 7 jours)", () => {
  it("24 h ou 7 jours à partir de maintenant", () => {
    expect(extendEnergy(null, ENERGY_24H_MS, T0)).toBe(T0 + DAY);
    expect(extendEnergy(T0 - HOUR, ENERGY_7D_MS, T0)).toBe(T0 + 7 * DAY);
  });

  it("racheter pendant les vies illimitées ajoute la durée à la fin actuelle", () => {
    const first = extendEnergy(null, ENERGY_24H_MS, T0);
    const second = extendEnergy(first, ENERGY_7D_MS, T0 + 10 * HOUR);
    expect(second).toBe(T0 + DAY + 7 * DAY);
    expect(extendEnergy(second, ENERGY_24H_MS, T0 + 2 * DAY)).toBe(T0 + 9 * DAY);
  });

  it("vies illimitées et erreurs gratuites pendant les vies illimitées, puis retour au stock", () => {
    const hearts = { count: 0, updatedAt: T0 };
    const energyUntil = T0 + DAY;
    const during = livesStatus({ hearts, energyUntil, isPro: false }, T0 + HOUR);
    expect(during).toMatchObject({ mode: "energy", unlimited: true, blocked: false, energyMsLeft: 23 * HOUR });
    expect(mistakeCostsHeart({ energyUntil, isPro: false }, "lesson", T0 + HOUR)).toBe(false);
    expect(mistakeCostsHeart({ energyUntil, isPro: false }, "lesson", T0 + DAY)).toBe(true);
    // La recharge a continué pendant les vies illimitées.
    expect(livesStatus({ hearts, energyUntil, isPro: false }, T0 + DAY)).toMatchObject({ mode: "hearts", count: 5 });
  });
});

describe("Skalzy Pro prioritaire", () => {
  it("Pro l'emporte sur les vies illimitées achetées et le stock", () => {
    const hearts = { count: 0, updatedAt: T0 };
    const status = livesStatus({ hearts, energyUntil: T0 + DAY, isPro: true }, T0);
    expect(status).toMatchObject({ mode: "pro", unlimited: true, blocked: false, energyUntil: null, energyMsLeft: null });
    expect(mistakeCostsHeart({ energyUntil: null, isPro: true }, "quiz", T0)).toBe(false);
    expect(livesStatus({ hearts, energyUntil: null, isPro: false }, T0).blocked).toBe(true);
  });
});

describe("révision", () => {
  const morning = T0;
  it("4/5 rend 1 vie, 3/5 non ; une erreur en révision ne coûte rien", () => {
    const h = { count: 0, updatedAt: morning };
    // Une révision ratée compte quand même comme un des 3 essais du jour.
    expect(applyReviewResult(h, noLog, 3, morning)).toMatchObject({ passed: false, rewarded: false, hearts: { count: 0 }, log: { count: 1 } });
    const ok = applyReviewResult(h, noLog, 4, morning);
    expect(ok).toMatchObject({ passed: true, rewarded: true, hearts: { count: 1 }, log: { day: "2026-12-03", count: 1 } });
    // La recharge en cours n'est pas remise à zéro.
    expect(ok.hearts.updatedAt).toBe(morning);
    expect(mistakeCostsHeart({ energyUntil: null, isPro: false }, "review", morning)).toBe(false);
  });

  it("3 vies maximum par jour calendaire, remis à zéro le lendemain", () => {
    let hearts = { count: 0, updatedAt: morning };
    let log = noLog;
    for (let i = 0; i < REVIEW_DAILY_LIMIT; i++) {
      const r = applyReviewResult(hearts, log, 5, morning + i * 60_000);
      expect(r.rewarded).toBe(true);
      ({ hearts, log } = r);
    }
    expect(hearts.count).toBe(3);
    expect(reviewsLeftToday(log, new Date(morning))).toBe(0);
    const fourth = applyReviewResult(hearts, log, 5, morning + HOUR);
    expect(fourth.rewarded).toBe(false);
    expect(fourth.hearts.count).toBe(3);

    const tomorrow = new Date("2026-12-04T00:05:00").getTime();
    expect(reviewsLeftToday(log, new Date(tomorrow))).toBe(REVIEW_DAILY_LIMIT);
    // Entre-temps, la recharge a rempli les vies : plus rien à gagner.
    expect(applyReviewResult(hearts, log, 4, tomorrow)).toMatchObject({ rewarded: false, hearts: { count: 5 } });
    const empty = { count: 0, updatedAt: tomorrow };
    expect(applyReviewResult(empty, log, 4, tomorrow)).toMatchObject({ rewarded: true, log: { day: "2026-12-04", count: 1 } });
  });

  it("jamais au-delà de 5 vies (et ne consomme pas la révision)", () => {
    const full = { count: 5, updatedAt: morning };
    expect(canEarnReviewHeart(full, noLog, morning)).toBe(false);
    const r = applyReviewResult(full, noLog, 5, morning);
    expect(r).toMatchObject({ passed: true, rewarded: false, hearts: { count: 5 }, log: noLog });
    expect(applyReviewResult({ count: 4, updatedAt: morning }, noLog, 5, morning).hearts.count).toBe(5);
  });

  it("enregistre les ratés ; une bonne réponse en révision les retire", () => {
    let missed = recordAnswer({}, "a", false, "lesson", 1);
    missed = recordAnswer(missed, "a", false, "quiz", 2);
    missed = recordAnswer(missed, "b", true, "lesson", 3);
    expect(missed).toEqual({ a: { count: 2, lastMissedAt: 2 } });
    expect(recordAnswer(missed, "a", true, "lesson", 4)).toBe(missed);
    expect(recordAnswer(missed, "a", true, "review", 4)).toEqual({});
  });

  it("tire 5 exercices déjà vus, les ratés d'abord", () => {
    const seen = ["a", "b", "c", "d", "e", "f", "g", "h"].map((id) => ({ id }));
    const missed = { g: { count: 1, lastMissedAt: 10 }, c: { count: 3, lastMissedAt: 1 }, h: { count: 1, lastMissedAt: 20 } };
    const picked = pickReviewExercises(seen, missed, 5, () => 0.42);
    expect(picked).toHaveLength(5);
    expect(picked.slice(0, 3).map((e) => e.id)).toEqual(["c", "h", "g"]);
    expect(new Set(picked.map((e) => e.id)).size).toBe(5);
    expect(pickReviewExercises(seen.slice(0, 2), {}, 5)).toHaveLength(2);
  });

  it("les exercices viennent des leçons faites (et des ratés), dans le vrai contenu", () => {
    const lesson = MODULES[0].lessons[0];
    const otherMiss = MODULES[1].lessons[0].exercises[0].id;
    const missed = { [otherMiss]: { count: 1, lastMissedAt: 1 } };
    const seen = seenExercises({ [lesson.id]: {} }, missed);
    expect(seen.map((e) => e.id).sort()).toEqual([...lesson.exercises.map((e) => e.id), otherMiss].sort());
    const review = buildReview({ [lesson.id]: {} }, missed);
    expect(review[0].id).toBe(otherMiss);
    expect(review.length).toBe(Math.min(5, seen.length));
  });

  it("la session de révision ne rejoue pas les erreurs et se note sur 5", () => {
    const exercises: Exercise[] = ["1", "2", "3", "4", "5"].map((id) => ({
      id,
      type: "true_false",
      statement: id,
      answer: true,
      explanation: "",
    }));
    let s = createSession([], exercises, { retryMistakes: false });
    for (let i = 0; i < 5; i++) {
      s = sessionReducer(s, { type: "graded", result: { correct: i !== 2, solution: "Vrai" } });
      s = sessionReducer(s, { type: "next" });
    }
    expect(isFinished(s)).toBe(true);
    expect(currentStep(s)).toBeUndefined();
    expect(s.firstTryCorrect).toBe(4);
    expect(firstTryScore(s)).toBe(0.8);
  });
});

describe("achats consommables (mock)", () => {
  it("6 produits aux bons identifiants et prix par défaut, sans le pack 15 vies", () => {
    expect(CONSUMABLES.map((p) => [p.productId, p.priceLabel, p.title])).toEqual([
      ["app.skalzy.ios.hearts5", "0,99 €", "5 vies"],
      ["app.skalzy.ios.unlimited24h", "3,99 €", "Vies illimitées 24 h"],
      ["app.skalzy.ios.unlimited7d", "6,99 €", "Vies illimitées 7 jours"],
      ["app.skalzy.ios.gems500", "0,99 €", "500 gemmes"],
      ["app.skalzy.ios.gems1500", "2,99 €", "1\u00a0500 gemmes"],
      ["app.skalzy.ios.gems4000", "6,99 €", "4\u00a0000 gemmes"],
    ]);
    expect(CONSUMABLES.some((p) => p.productId.includes("hearts15"))).toBe(false);
    expect(getConsumable("hearts5").grant).toEqual({ kind: "hearts", amount: 5 });
    expect(getConsumable("energy24h").grant).toEqual({ kind: "energy", durationMs: DAY });
    expect(getConsumable("energy7d").grant).toEqual({ kind: "energy", durationMs: 7 * DAY });
    expect(CONSUMABLES.filter(isGemsPack).map((p) => [p.grant, p.highlight])).toEqual([
      [{ kind: "gems", amount: 500 }, undefined],
      [{ kind: "gems", amount: 1500 }, "Populaire"],
      [{ kind: "gems", amount: 4000 }, "Meilleur prix"],
    ]);
    // Packs de vies (feuille des vies, « Plus de vies ») et packs de gemmes (garde-robe) séparés.
    expect(CONSUMABLES.filter(isLivesPack).map((p) => p.id)).toEqual(["hearts5", "energy24h", "energy7d"]);
  });

  it("réussit après confirmation, sinon annulé", async () => {
    let answer = true;
    const service = createMockPurchases({ confirm: async () => answer, delayMs: 0 });
    expect(await service.purchaseConsumable("hearts5")).toMatchObject({ ok: true, productId: "hearts5" });
    answer = false;
    expect(await service.purchaseConsumable("energy24h")).toEqual({ ok: false, cancelled: true, productId: "energy24h" });
  });
});

it("formats de durée", () => {
  expect(formatDuration(4 * HOUR)).toBe("4 h 00 min");
  expect(formatDuration(HOUR + 5 * 60_000)).toBe("1 h 05 min");
  expect(formatDuration(30_000)).toBe("1 min");
  expect(formatDuration(6 * DAY + 23 * HOUR)).toBe("6 j 23 h");
  expect(formatCountdown(4 * HOUR - 1000)).toBe("3:59:59");
  expect(formatCountdown(65_000)).toBe("1:05");
});

describe("révision : 3 essais par jour, réussis ou non", () => {
  const T = Date.parse("2026-12-05T09:00:00Z");
  it("deux échecs puis une réussite épuisent la journée", () => {
    let log = { day: null as string | null, count: 0 };
    const hearts = { count: 0, updatedAt: T };
    log = applyReviewResult(hearts, log, 1, T).log;
    log = applyReviewResult(hearts, log, 2, T).log;
    const third = applyReviewResult(hearts, log, 5, T);
    expect(third).toMatchObject({ rewarded: true, log: { count: 3 } });
    expect(applyReviewResult(third.hearts, third.log, 5, T)).toMatchObject({ rewarded: false, log: { count: 3 } });
  });
  it("vies pleines : la révision ne compte pas (simple entraînement)", () => {
    expect(applyReviewResult({ count: 5, updatedAt: T }, { day: null, count: 0 }, 1, T).log.count).toBe(0);
  });
  it("quitter en cours compte un essai, jamais plus de 3", () => {
    expect(countReviewAttempt({ day: null, count: 0 }, T).count).toBe(1);
    expect(countReviewAttempt({ day: "2026-12-05", count: 3 }, T).count).toBe(3);
  });
});
