import { curriculum, modules } from "../content";
import type { Lesson, Module, Parcours } from "../types/content";

const curriculumIds = new Set(curriculum.modules.map((m) => m.id));

/** Modules du programme, triés dans l'ordre du parcours. */
export const MODULES: readonly Module[] = modules
  .filter((m) => curriculumIds.has(m.id))
  .slice()
  .sort((a, b) => a.order - b.order);

const byId = new Map(MODULES.map((m) => [m.id, m]));

export const PARCOURS: readonly Parcours[] = curriculum.parcours.slice().sort((a, b) => a.order - b.order);

export interface ParcoursSection {
  parcours: Parcours;
  modules: Module[];
}

export const SECTIONS: readonly ParcoursSection[] = PARCOURS.map((parcours) => ({
  parcours,
  modules: MODULES.filter((m) => m.parcours === parcours.id),
}));

export function getModule(id: string | undefined): Module | undefined {
  return id ? byId.get(id) : undefined;
}

export function getLesson(module: Module | undefined, lessonId: string | undefined): Lesson | undefined {
  return module?.lessons.find((l) => l.id === lessonId);
}

export function moduleIndex(id: string): number {
  return MODULES.findIndex((m) => m.id === id);
}
