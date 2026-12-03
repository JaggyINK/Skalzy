// Règles de déblocage : fonctions pures à partir de la progression.
// Les modules ne se débloquent plus en séquence : c'est le freemium (3 au choix) qui limite.
import { gamesOf } from "../features/games/engine";
import type { Game, Lesson, Module } from "../types/content";

export type NodeStatus = "locked" | "available" | "completed";

export interface ProgressSnapshot {
  completedLessons: Readonly<Record<string, unknown>>;
  passedQuizzes: Readonly<Record<string, unknown>>;
  completedGames?: Readonly<Record<string, unknown>>;
  startedModules?: readonly string[];
  lastModuleId?: string | null;
}

export function lessonsDone(module: Module, progress: ProgressSnapshot): number {
  return module.lessons.filter((l) => l.id in progress.completedLessons).length;
}

export function allLessonsDone(module: Module, progress: ProgressSnapshot): boolean {
  return lessonsDone(module, progress) === module.lessons.length;
}

/** Part du module terminée (leçons, jeux et quiz). */
export function moduleCompletion(module: Module, progress: ProgressSnapshot): number {
  const games = gamesOf(module);
  const total = module.lessons.length + games.length + 1;
  const done =
    lessonsDone(module, progress) +
    games.filter((g) => g.id in (progress.completedGames ?? {})).length +
    (module.id in progress.passedQuizzes ? 1 : 0);
  return done / total;
}

export function moduleStatus(module: Module, progress: ProgressSnapshot): NodeStatus {
  return allLessonsDone(module, progress) ? "completed" : "available";
}

/** Les leçons se débloquent l'une après l'autre dans un module. */
export function lessonStatus(module: Module, lessonIndex: number, progress: ProgressSnapshot): NodeStatus {
  const lesson = module.lessons[lessonIndex];
  if (!lesson) return "locked";
  if (lesson.id in progress.completedLessons) return "completed";
  if (lessonIndex === 0) return "available";
  return module.lessons[lessonIndex - 1].id in progress.completedLessons ? "available" : "locked";
}

/** Un jeu s'ouvre quand la leçon `afterLesson` est terminée. */
export function gameStatus(module: Module, game: Game, progress: ProgressSnapshot): NodeStatus {
  if (game.id in (progress.completedGames ?? {})) return "completed";
  const lesson = module.lessons[clampAfter(game.afterLesson, module) - 1];
  return lesson && lesson.id in progress.completedLessons ? "available" : "locked";
}

export function quizStatus(module: Module, progress: ProgressSnapshot): NodeStatus {
  if (module.id in progress.passedQuizzes) return "completed";
  return allLessonsDone(module, progress) ? "available" : "locked";
}

function clampAfter(afterLesson: number, module: Module): number {
  return Math.min(module.lessons.length, Math.max(1, Math.round(afterLesson) || 1));
}

export type PathNode =
  | { kind: "lesson"; key: string; lesson: Lesson; index: number }
  | { kind: "game"; key: string; game: Game }
  | { kind: "quiz"; key: string };

/** Chemin du module : leçons, chaque jeu après sa leçon `afterLesson`, puis le quiz final. */
export function modulePath(module: Module): PathNode[] {
  const games = gamesOf(module);
  const nodes: PathNode[] = [];
  module.lessons.forEach((lesson, index) => {
    nodes.push({ kind: "lesson", key: lesson.id, lesson, index });
    for (const game of games) {
      if (clampAfter(game.afterLesson, module) === index + 1) nodes.push({ kind: "game", key: game.id, game });
    }
  });
  nodes.push({ kind: "quiz", key: `${module.id}-quiz` });
  return nodes;
}

/** Module en cours : le dernier ouvert s'il n'est pas fini, sinon un module démarré non fini, sinon le premier non fini. */
export function currentModuleIndex(modules: readonly Module[], progress: ProgressSnapshot): number {
  const unfinished = (m: Module) => !allLessonsDone(m, progress);
  const last = modules.findIndex((m) => m.id === progress.lastModuleId);
  if (last !== -1 && unfinished(modules[last])) return last;
  const started = modules.findIndex((m) => progress.startedModules?.includes(m.id) && unfinished(m));
  if (started !== -1) return started;
  const first = modules.findIndex(unfinished);
  return first === -1 ? modules.length - 1 : first;
}

/** Prochaine leçon à faire dans un module (undefined si toutes faites). */
export function nextLessonIndex(module: Module, progress: ProgressSnapshot): number | undefined {
  const index = module.lessons.findIndex((l) => !(l.id in progress.completedLessons));
  return index === -1 ? undefined : index;
}
