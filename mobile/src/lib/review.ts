// Révision : exercices déjà vus (leçons terminées et exercices ratés), ratés en priorité.
import type { Exercise } from "../types/content";
import { type MissedExercise, pickReviewExercises, REVIEW_SIZE } from "./gamification";
import { MODULES } from "./content";
import { pickTraining, type TrainingCandidate, TRAINING_SIZE } from "./motivation/training";

interface IndexedExercise {
  exercise: Exercise;
  lessonId: string;
}

let index: Map<string, IndexedExercise> | null = null;

/** Tous les exercices du programme (leçons et quiz finaux), par id. */
function exerciseIndex(): Map<string, IndexedExercise> {
  if (index) return index;
  index = new Map();
  for (const module of MODULES) {
    for (const lesson of module.lessons) {
      for (const exercise of lesson.exercises) index.set(exercise.id, { exercise, lessonId: lesson.id });
    }
    for (const exercise of module.finalQuiz.exercises) index.set(exercise.id, { exercise, lessonId: `${module.id}:quiz` });
  }
  return index;
}

/** Exercices déjà vus : ceux des leçons terminées, plus ceux ratés ailleurs (leçon en cours, quiz). */
export function seenExercises(
  completedLessons: Readonly<Record<string, unknown>>,
  missed: Readonly<Record<string, MissedExercise>>,
): Exercise[] {
  const seen: Exercise[] = [];
  for (const { exercise, lessonId } of exerciseIndex().values()) {
    if (lessonId in completedLessons || exercise.id in missed) seen.push(exercise);
  }
  return seen;
}

/** Une révision est possible s'il y a au moins 5 exercices déjà vus. */
export function canBuildReview(completedLessons: Readonly<Record<string, unknown>>, missed: Readonly<Record<string, MissedExercise>>): boolean {
  return seenExercises(completedLessons, missed).length >= REVIEW_SIZE;
}

export function buildReview(
  completedLessons: Readonly<Record<string, unknown>>,
  missed: Record<string, MissedExercise>,
  random: () => number = Math.random,
): Exercise[] {
  return pickReviewExercises(seenExercises(completedLessons, missed), missed, REVIEW_SIZE, random);
}

/**
 * Entraînement libre : exercices déjà vus classés par échéance de répétition espacée
 * (ratés d'abord, d'autant plus tôt qu'ils ont été ratés souvent, puis les plus anciens).
 */
export function buildTraining(
  completedLessons: Readonly<Record<string, { completedAt: string }>>,
  missed: Readonly<Record<string, MissedExercise>>,
  practicedAt: Readonly<Record<string, number>>,
  size = TRAINING_SIZE,
): Exercise[] {
  const candidates: (TrainingCandidate & { exercise: Exercise })[] = [];
  for (const { exercise, lessonId } of exerciseIndex().values()) {
    const lesson = completedLessons[lessonId];
    const miss = missed[exercise.id];
    if (!lesson && !miss) continue;
    const seenAt = lesson ? Date.parse(lesson.completedAt) || 0 : miss.lastMissedAt;
    candidates.push({ id: exercise.id, seenAt, missed: miss, practicedAt: practicedAt[exercise.id], exercise });
  }
  return pickTraining(candidates, size).map((c) => c.exercise);
}
