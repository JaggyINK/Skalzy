import { MODULES, SECTIONS } from "../lib/content";
import { gradeExercise } from "../features/lesson/engine/grading";
import { shuffle } from "../features/lesson/engine/shuffle";
import type { Exercise } from "../types/content";

/** Réponse parfaite construite à partir du contenu (après mélange, comme dans l'app). */
function perfectResponse(e: Exercise) {
  switch (e.type) {
    case "mcq":
    case "fill_blank":
    case "scenario":
      return { kind: "choice" as const, text: shuffle(e.choices).find((c) => c === e.choices[e.answer])! };
    case "true_false":
      return { kind: "boolean" as const, value: e.answer };
    case "order":
      return { kind: "order" as const, items: e.items.slice() };
    case "match":
      return { kind: "match" as const, pairs: shuffle(e.pairs) };
    case "calc":
      return { kind: "number" as const, raw: String(e.answer).replace(".", ",") };
  }
}

describe("contenu embarqué", () => {
  it("contient les 26 modules répartis en 5 parcours", () => {
    expect(MODULES).toHaveLength(26);
    expect(SECTIONS).toHaveLength(5);
  });

  it("chaque exercice est réussi avec la bonne réponse", () => {
    for (const m of MODULES) {
      const all = [...m.lessons.flatMap((l) => l.exercises), ...m.finalQuiz.exercises];
      for (const e of all) {
        expect([e.id, gradeExercise(e, perfectResponse(e)).correct]).toEqual([e.id, true]);
      }
    }
  });
});

import { gamesOf } from "../features/games/engine";
import { compileSimulator, defaultValues, isInTarget } from "../features/games/engine/simulator";
import { parseFormula } from "../lib/formula";

describe("mini-jeux du contenu", () => {
  const games = MODULES.flatMap((m) => gamesOf(m).map((g) => ({ m, g })));

  it("sont tous d'un type pris en charge", () => {
    for (const { g } of games) expect(["swipe", "simulator", "spot_error", "speed_round", "builder"]).toContain(g.type);
  });

  it("simulateurs : formule analysable, cible non atteinte au départ", () => {
    for (const { g } of games) {
      if (g.type !== "simulator") continue;
      expect(() => parseFormula(g.formula)).not.toThrow();
      const result = compileSimulator(g)(defaultValues(g));
      expect([g.id, Number.isFinite(result), isInTarget(result, g.target)]).toEqual([g.id, true, false]);
    }
  });

  it("spot_error et builder : références cohérentes", () => {
    for (const { g } of games) {
      if (g.type === "spot_error") {
        const ids = new Set(g.blocks.map((b) => b.id));
        for (const e of g.errors) expect([g.id, ids.has(e.blockId)]).toEqual([g.id, true]);
      }
      if (g.type === "builder") {
        for (const s of g.slots) expect([g.id, s.options[s.answer] !== undefined]).toEqual([g.id, true]);
      }
    }
  });
});
