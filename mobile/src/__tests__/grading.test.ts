import {
  gradeCalc,
  gradeChoice,
  gradeExercise,
  gradeMatch,
  gradeOrder,
  parseNumber,
} from "../features/lesson/engine/grading";
import { shuffle, shuffleNotInOrder } from "../features/lesson/engine/shuffle";
import type { CalcExercise, MatchExercise, McqExercise, OrderExercise } from "../types/content";

const mcq: McqExercise = {
  id: "t-mcq",
  type: "mcq",
  prompt: "?",
  choices: ["A", "B", "C", "D"],
  answer: 2,
  explanation: "",
};

describe("choix (mcq / fill_blank / scenario)", () => {
  it("retrouve la bonne réponse par son texte, quel que soit l'ordre affiché", () => {
    for (let i = 0; i < 20; i++) {
      const displayed = shuffle(mcq.choices);
      const picked = displayed.find((t) => t === "C")!;
      expect(gradeChoice(mcq, picked)).toBe(true);
      expect(gradeChoice(mcq, displayed.find((t) => t !== "C")!)).toBe(false);
    }
  });
  it("donne la bonne réponse en solution", () => {
    expect(gradeExercise(mcq, { kind: "choice", text: "A" })).toEqual({ correct: false, solution: "C" });
  });
});

describe("order", () => {
  const ex: OrderExercise = { id: "o", type: "order", prompt: "", items: ["1", "2", "3", "4"], explanation: "" };
  it("accepte uniquement le bon ordre", () => {
    expect(gradeOrder(ex, ["1", "2", "3", "4"])).toBe(true);
    expect(gradeOrder(ex, ["2", "1", "3", "4"])).toBe(false);
    expect(gradeOrder(ex, ["1", "2", "3"])).toBe(false);
  });
  it("ne propose jamais les items déjà dans l'ordre", () => {
    for (let i = 0; i < 200; i++) expect(shuffleNotInOrder(ex.items)).not.toEqual(ex.items);
    // Même avec un générateur qui ne mélange rien.
    expect(shuffleNotInOrder(ex.items, () => 0.999)).not.toEqual(ex.items);
  });
});

describe("match", () => {
  const ex: MatchExercise = {
    id: "m",
    type: "match",
    prompt: "",
    pairs: [
      ["Bougie", "Physique"],
      ["Ebook", "Digital"],
      ["T-shirt", "Physique"],
    ],
    explanation: "",
  };
  it("compare les paires par leur texte, pas par leur position", () => {
    expect(
      gradeMatch(ex, [
        ["T-shirt", "Physique"],
        ["Bougie", "Physique"],
        ["Ebook", "Digital"],
      ]),
    ).toBe(true);
  });
  it("accepte une valeur de droite répétée, sur n'importe quelle tuile identique", () => {
    // Les deux tuiles « Physique » sont interchangeables.
    expect(
      gradeMatch(ex, [
        ["Bougie", "Physique"],
        ["T-shirt", "Physique"],
        ["Ebook", "Digital"],
      ]),
    ).toBe(true);
  });
  it("refuse une mauvaise association", () => {
    expect(
      gradeMatch(ex, [
        ["Bougie", "Digital"],
        ["T-shirt", "Physique"],
        ["Ebook", "Physique"],
      ]),
    ).toBe(false);
  });
});

describe("calc", () => {
  const ex: CalcExercise = {
    id: "c",
    type: "calc",
    context: "",
    prompt: "",
    answer: 4,
    tolerance: 0.05,
    unit: "",
    explanation: "",
  };
  it("lit la virgule, le point et les espaces", () => {
    expect(parseNumber("4,5")).toBe(4.5);
    expect(parseNumber("4.5")).toBe(4.5);
    expect(parseNumber("1 200")).toBe(1200);
    expect(parseNumber("12,")).toBe(12);
    expect(parseNumber("abc")).toBeNull();
    expect(parseNumber("")).toBeNull();
  });
  it("applique la tolérance", () => {
    expect(gradeCalc(ex, "4")).toBe(true);
    expect(gradeCalc(ex, "4,05")).toBe(true);
    expect(gradeCalc(ex, "3.95")).toBe(true);
    expect(gradeCalc(ex, "4,1")).toBe(false);
    expect(gradeCalc({ ...ex, answer: 0.3, tolerance: 0 }, "0,3")).toBe(true);
  });
});
