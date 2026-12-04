import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useReducer, useRef } from "react";

import { getLesson, getModule } from "../../lib/content";
import { isPracticeMode, lessonXp, QUIZ_PASS_SCORE, QUIZ_XP, type SessionMode } from "../../lib/gamification";
import type { QuestDef } from "../../lib/motivation/quests";
import { useIsPro } from "../../store/entitlementsStore";
import { useLives } from "../lives/useLives";
import { useProgress } from "../../store/progressStore";
import type { Card, Exercise, Module } from "../../types/content";
import { type ExerciseResponse, gradeExercise } from "./engine/grading";
import { createSession, currentStep, firstTryScore, isFinished, progressOf, sessionReducer } from "./engine/session";
import { playSound } from "../../services/sounds";

export const QUIZ_ID = "quiz";

export const REVIEW_ID = "review";
export const TRAINING_ID = "training";

/** Quêtes terminées, passées à l'écran de fin (« titre|gemmes;… »). */
export function encodeQuests(quests: readonly QuestDef[]): string {
  return quests.map((q) => `${q.title.replace(/[|;]/g, " ")}|${q.reward}`).join(";");
}

export function decodeQuests(value: string | undefined): { title: string; reward: number }[] {
  if (!value) return [];
  return value
    .split(";")
    .map((part) => part.split("|"))
    .filter((p) => p.length === 2)
    .map(([title, reward]) => ({ title, reward: Number(reward) || 0 }));
}

export interface LessonSource {
  /** Module de la leçon ou du quiz ; null pour une révision ou un entraînement (plusieurs modules). */
  module: Module | null;
  kind: SessionMode;
  title: string;
  xp: number;
  lessonId: string;
  cards: Card[];
  exercises: Exercise[];
}

export function resolveLessonSource(moduleId?: string, lessonId?: string): LessonSource | undefined {
  const module = getModule(moduleId);
  if (!module || !lessonId) return undefined;
  if (lessonId === QUIZ_ID) {
    return {
      module,
      kind: "quiz",
      title: `Quiz : ${module.title}`,
      xp: QUIZ_XP,
      lessonId,
      cards: [],
      exercises: module.finalQuiz.exercises,
    };
  }
  const lesson = getLesson(module, lessonId);
  if (!lesson) return undefined;
  return { module, kind: "lesson", title: lesson.title, xp: lesson.xp, lessonId, cards: lesson.cards, exercises: lesson.exercises };
}

/** Révision : 5 exercices déjà vus, sans cartes ; une erreur ne coûte pas de vie et ne revient pas. */
export function reviewSource(exercises: Exercise[]): LessonSource {
  return { module: null, kind: "review", title: "Révision", xp: 0, lessonId: REVIEW_ID, cards: [], exercises };
}

/** Entraînement libre : comme une révision, avec XP et gemmes réduits et sans vie à gagner. */
export function trainingSource(exercises: Exercise[]): LessonSource {
  return { module: null, kind: "training", title: "Entraînement", xp: 0, lessonId: TRAINING_ID, cards: [], exercises };
}

/** Orchestration d'une leçon : file d'étapes, correction, vies, haptique et fin de leçon. */
export function useLessonSession(source: LessonSource) {
  const [state, dispatch] = useReducer(sessionReducer, source, (s) =>
    createSession(s.cards, s.exercises, { retryMistakes: !isPracticeMode(s.kind) }),
  );
  const lives = useLives();
  const isPro = useIsPro();
  const answerExercise = useProgress((s) => s.answerExercise);
  const completeLesson = useProgress((s) => s.completeLesson);
  const completeQuiz = useProgress((s) => s.completeQuiz);
  const completeReview = useProgress((s) => s.completeReview);
  const completeTraining = useProgress((s) => s.completeTraining);
  const finishedRef = useRef(false);

  const step = currentStep(state);
  const finished = isFinished(state);

  const firstTry = step?.kind === "exercise" && step.attempt === 0;
  const check = useCallback(
    (exercise: Exercise, response: ExerciseResponse) => {
      const result = gradeExercise(exercise, response);
      void Haptics.notificationAsync(
        result.correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
      );
      playSound(result.correct ? "correct" : "wrong");
      // Vie retirée selon les règles (révision, vies illimitées et Pro : gratuit) ; ratés mémorisés pour la révision ;
      // précision du premier coup et quêtes (bonnes réponses, d'affilée).
      answerExercise({ exerciseId: exercise.id, correct: result.correct, mode: source.kind, isPro, firstTry });
      dispatch({ type: "graded", result });
    },
    [answerExercise, isPro, source.kind, firstTry],
  );

  const continueCard = useCallback(() => dispatch({ type: "continueCard" }), []);
  const next = useCallback(() => dispatch({ type: "next" }), []);

  useEffect(() => {
    if (!finished || finishedRef.current) return;
    finishedRef.current = true;
    const score = firstTryScore(state);
    if (source.kind === "training") {
      const outcome = completeTraining({ correct: state.firstTryCorrect });
      router.replace({
        pathname: "/lesson-complete",
        params: {
          kind: "training",
          correct: String(state.firstTryCorrect),
          total: String(state.exerciseCount),
          passed: outcome.passed ? "1" : "0",
          xp: String(outcome.xp),
          gems: String(outcome.gems),
          quests: encodeQuests(outcome.quests),
        },
      });
      return;
    }
    if (source.kind === "review" || !source.module) {
      const outcome = completeReview({ correct: state.firstTryCorrect });
      router.replace({
        pathname: "/lesson-complete",
        params: {
          kind: "review",
          correct: String(state.firstTryCorrect),
          total: String(state.exerciseCount),
          passed: outcome.passed ? "1" : "0",
          rewarded: outcome.rewarded ? "1" : "0",
          gems: String(outcome.gems),
          quests: encodeQuests(outcome.quests),
        },
      });
      return;
    }
    let xp: number;
    let passed = true;
    let rewards;
    if (source.kind === "quiz") {
      passed = score >= QUIZ_PASS_SCORE;
      xp = passed ? source.xp : Math.round(source.xp / 2);
      rewards = completeQuiz({ moduleId: source.module.id, xp, score, passed });
    } else {
      xp = lessonXp(source.xp, state.mistakes);
      rewards = completeLesson({ lessonId: source.lessonId, xp, mistakes: state.mistakes });
    }
    router.replace({
      pathname: "/lesson-complete",
      params: {
        moduleId: source.module.id,
        kind: source.kind,
        xp: String(xp),
        mistakes: String(state.mistakes),
        score: String(Math.round(score * 100)),
        passed: passed ? "1" : "0",
        gems: String(rewards.gems),
        quests: encodeQuests(rewards.quests),
      },
    });
  }, [finished, state, source, completeLesson, completeQuiz, completeReview, completeTraining]);

  return useMemo(
    () => ({
      state,
      step,
      finished,
      progress: progressOf(state),
      hearts: lives.count,
      unlimited: lives.unlimited,
      // En révision et en entraînement, les erreurs sont gratuites : jamais bloqué.
      outOfHearts: !isPracticeMode(source.kind) && lives.blocked && state.phase === "answering" && !finished,
      check,
      continueCard,
      next,
    }),
    [state, step, finished, lives.count, lives.unlimited, lives.blocked, source.kind, check, continueCard, next],
  );
}
