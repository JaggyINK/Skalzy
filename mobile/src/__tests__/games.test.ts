import { gradeBuilder } from "../features/games/engine/builder";
import { compileSimulator, defaultValues, isInTarget, snapToStep } from "../features/games/engine/simulator";
import { answerSpeed, comboMultiplier, initialSpeedState } from "../features/games/engine/speedRound";
import { gradeSpotError } from "../features/games/engine/spotError";
import { gradeSwipe, swipeDecision } from "../features/games/engine/swipe";
import { DEMO_BUILDER, DEMO_SIMULATOR, DEMO_SPOT_ERROR, DEMO_SWIPE } from "../features/games/demoGames";

describe("swipe", () => {
  it("corrige selon le côté et décide selon distance ou vitesse", () => {
    expect(gradeSwipe(DEMO_SWIPE.cards[0], "left")).toBe(true);
    expect(gradeSwipe(DEMO_SWIPE.cards[0], "right")).toBe(false);
    expect(swipeDecision(150, 0, 100)).toBe("right");
    expect(swipeDecision(-40, -1200, 100)).toBe("left");
    expect(swipeDecision(20, 0, 100)).toBeNull();
  });
});

describe("simulator", () => {
  const evaluate = compileSimulator(DEMO_SIMULATOR);
  it("n'atteint pas la cible avec les valeurs par défaut, mais l'atteint en bougeant les curseurs", () => {
    expect(isInTarget(evaluate(defaultValues(DEMO_SIMULATOR)), DEMO_SIMULATOR.target)).toBe(false);
    expect(isInTarget(evaluate({ budget: 100, conv: 4 }), DEMO_SIMULATOR.target)).toBe(true);
  });
  it("aligne les valeurs sur le pas sans bruit flottant", () => {
    const conv = DEMO_SIMULATOR.variables[1];
    expect(snapToStep(1.2345, conv)).toBe(1.2);
    expect(snapToStep(99, conv)).toBe(5);
  });
});

describe("spot_error", () => {
  it("distingue trouvées, manquées et faux positifs", () => {
    const r = gradeSpotError(DEMO_SPOT_ERROR, new Set(["b1", "b3"]));
    expect(r.verdicts).toMatchObject({ b1: "found", b5: "missed", b3: "wrong", b2: "neutral" });
    expect([r.found, r.total, r.wrong, r.perfect]).toEqual([1, 2, 1, false]);
    expect(gradeSpotError(DEMO_SPOT_ERROR, new Set(["b1", "b5"])).perfect).toBe(true);
  });
});

describe("speed_round", () => {
  it("compte le score avec combo", () => {
    let s = initialSpeedState;
    for (let i = 0; i < 4; i++) s = answerSpeed(s, true, true);
    // 3 réponses à ×1 puis 1 à ×2
    expect(s.score).toBe(10 + 10 + 10 + 20);
    s = answerSpeed(s, true, false);
    expect([s.combo, s.bestCombo, s.correct]).toEqual([0, 4, 4]);
    expect(comboMultiplier(10)).toBe(3);
  });
});

describe("builder", () => {
  it("corrige case par case, par le texte", () => {
    const chosen = DEMO_BUILDER.slots.map((s) => s.options[s.answer]);
    expect(gradeBuilder(DEMO_BUILDER, chosen)).toEqual([true, true, true]);
    chosen[1] = DEMO_BUILDER.slots[1].options[0];
    expect(gradeBuilder(DEMO_BUILDER, [chosen[0], chosen[1], null])).toEqual([true, false, false]);
  });
});
