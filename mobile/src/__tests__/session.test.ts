import { createSession, currentStep, isFinished, progressOf, sessionReducer } from "../features/lesson/engine/session";
import type { Card, Exercise } from "../types/content";

const cards: Card[] = [{ type: "concept", body: "x" }];
const exercises: Exercise[] = [
  { id: "e1", type: "true_false", statement: "a", answer: true, explanation: "" },
  { id: "e2", type: "true_false", statement: "b", answer: false, explanation: "" },
];

describe("session de leçon", () => {
  it("affiche les cartes puis les exercices, et rejoue les erreurs en fin de leçon", () => {
    let s = createSession(cards, exercises);
    expect(currentStep(s)?.kind).toBe("card");
    s = sessionReducer(s, { type: "continueCard" });

    s = sessionReducer(s, { type: "graded", result: { correct: false, solution: "Vrai" } });
    expect(s.mistakes).toBe(1);
    s = sessionReducer(s, { type: "next" });
    s = sessionReducer(s, { type: "graded", result: { correct: true, solution: "Faux" } });
    s = sessionReducer(s, { type: "next" });

    const retry = currentStep(s);
    expect(retry?.kind === "exercise" && retry.exercise.id).toBe("e1");
    expect(retry?.kind === "exercise" && retry.attempt).toBe(1);
    expect(isFinished(s)).toBe(false);

    s = sessionReducer(s, { type: "graded", result: { correct: true, solution: "Vrai" } });
    s = sessionReducer(s, { type: "next" });
    expect(isFinished(s)).toBe(true);
    expect(progressOf(s)).toBe(1);
    expect(s.firstTryCorrect).toBe(1);
  });
});
