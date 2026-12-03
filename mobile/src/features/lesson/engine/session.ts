import type { Card, Exercise } from "../../../types/content";
import type { GradeResult } from "./grading";

/** Une étape affichée dans le lecteur : une carte ou un exercice (éventuellement rejoué). */
export type Step =
  | { kind: "card"; key: string; card: Card }
  | { kind: "exercise"; key: string; exercise: Exercise; attempt: number };

export interface SessionState {
  queue: Step[];
  index: number;
  /** Nombre d'unités à valider : cartes + exercices distincts. */
  total: number;
  done: number;
  mistakes: number;
  /** Exercices réussis du premier coup (pour le score du quiz). */
  firstTryCorrect: number;
  exerciseCount: number;
  phase: "answering" | "feedback";
  lastResult: GradeResult | null;
  /** Un exercice raté revient en fin de file (leçon, quiz) ; pas en révision. */
  retryMistakes: boolean;
}

export type SessionAction =
  | { type: "continueCard" }
  | { type: "graded"; result: GradeResult }
  | { type: "next" };

export function createSession(
  cards: readonly Card[],
  exercises: readonly Exercise[],
  { retryMistakes = true }: { retryMistakes?: boolean } = {},
): SessionState {
  const queue: Step[] = [
    ...cards.map((card, i): Step => ({ kind: "card", key: `card-${i}`, card })),
    ...exercises.map((exercise): Step => ({ kind: "exercise", key: `${exercise.id}#0`, exercise, attempt: 0 })),
  ];
  return {
    queue,
    index: 0,
    total: queue.length,
    done: 0,
    mistakes: 0,
    firstTryCorrect: 0,
    exerciseCount: exercises.length,
    phase: "answering",
    lastResult: null,
    retryMistakes,
  };
}

export function currentStep(state: SessionState): Step | undefined {
  return state.queue[state.index];
}

export function isFinished(state: SessionState): boolean {
  return state.index >= state.queue.length;
}

export function progressOf(state: SessionState): number {
  return state.total === 0 ? 1 : state.done / state.total;
}

export function sessionReducer(state: SessionState, action: SessionAction): SessionState {
  const step = currentStep(state);
  switch (action.type) {
    case "continueCard": {
      if (step?.kind !== "card") return state;
      return { ...state, index: state.index + 1, done: state.done + 1 };
    }
    case "graded": {
      if (step?.kind !== "exercise" || state.phase !== "answering") return state;
      const { correct } = action.result;
      const retry: Step[] =
        correct || !state.retryMistakes
        ? []
        : [
            {
              kind: "exercise",
              key: `${step.exercise.id}#${step.attempt + 1}`,
              exercise: step.exercise,
              attempt: step.attempt + 1,
            },
          ];
      return {
        ...state,
        // Un exercice raté revient en fin de leçon.
        queue: [...state.queue, ...retry],
        done: correct || !state.retryMistakes ? state.done + 1 : state.done,
        mistakes: correct ? state.mistakes : state.mistakes + 1,
        firstTryCorrect: correct && step.attempt === 0 ? state.firstTryCorrect + 1 : state.firstTryCorrect,
        phase: "feedback",
        lastResult: action.result,
      };
    }
    case "next": {
      if (state.phase !== "feedback") return state;
      return { ...state, index: state.index + 1, phase: "answering", lastResult: null };
    }
  }
}

/** Part des exercices réussis du premier coup (0 à 1). */
export function firstTryScore(state: SessionState): number {
  return state.exerciseCount === 0 ? 1 : state.firstTryCorrect / state.exerciseCount;
}
