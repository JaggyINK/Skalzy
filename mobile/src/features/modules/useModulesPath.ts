import { useMemo } from "react";

import { useModuleAccess } from "../../hooks/useModuleAccess";
import { getModule, MODULES, PARCOURS } from "../../lib/content";
import {
  groupByParcours,
  type Level,
  levelPath,
  type ModuleCardState,
  moduleCardState,
  type ModuleProgressInfo,
  recommendedNext,
} from "../../lib/levelPath";
import { allLessonsDone, lessonsDone, moduleCompletion, type ProgressSnapshot } from "../../lib/progression";
import { useProgress } from "../../store/progressStore";
import type { Module, Parcours } from "../../types/content";

export interface ModuleRow {
  module: Module;
  state: ModuleCardState;
  optional: boolean;
  /** Rang dans le parcours recommandé (null si facultatif). */
  rank: number | null;
  lessonsDone: number;
  completion: number;
  hasBadge: boolean;
}

export interface StageGroup {
  parcours: Parcours;
  rows: ModuleRow[];
  /** Modules terminés dans l'étape. */
  doneCount: number;
}

const PARCOURS_ORDER = PARCOURS.map((p) => p.id);
const PARCOURS_BY_ID = new Map(PARCOURS.map((p) => [p.id, p]));

/**
 * Données de l'onglet Modules : parcours du niveau (levelPath), regroupé par étape, état de chaque carte
 * (progression + accès freemium) et module mis en avant. Sans niveau, on montre l'ordre du programme.
 */
export function useModulesPath(level: Level | null) {
  const completedLessons = useProgress((s) => s.completedLessons);
  const completedGames = useProgress((s) => s.completedGames);
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const lastModuleId = useProgress((s) => s.lastModuleId);
  const { accessOf, startedModules } = useModuleAccess();

  return useMemo(() => {
    const progress: ProgressSnapshot = { completedLessons, completedGames, passedQuizzes, startedModules, lastModuleId };
    const info = (id: string): ModuleProgressInfo => {
      const module = getModule(id);
      const done = module ? allLessonsDone(module, progress) : false;
      const started = !done && (startedModules.includes(id) || (module ? lessonsDone(module, progress) > 0 : false));
      return { done, started };
    };

    const path = levelPath(level ?? "debutant", MODULES);
    const recommendedId = level ? recommendedNext(path, info) : null;

    const groups: StageGroup[] = groupByParcours(path, PARCOURS_ORDER).flatMap((group) => {
      const parcours = PARCOURS_BY_ID.get(group.parcours);
      if (!parcours) return [];
      const rows = group.entries.flatMap((entry): ModuleRow[] => {
        const module = getModule(entry.moduleId);
        if (!module) return [];
        const moduleInfo = info(module.id);
        return [
          {
            module,
            optional: entry.optional,
            rank: entry.rank,
            state: moduleCardState(entry, moduleInfo, { locked: accessOf(module.id) === "paywall", recommendedId }),
            lessonsDone: lessonsDone(module, progress),
            completion: moduleCompletion(module, progress),
            hasBadge: module.id in passedQuizzes,
          },
        ];
      });
      return [{ parcours, rows, doneCount: rows.filter((r) => r.state === "done").length }];
    });

    const featured = recommendedId ? groups.flatMap((g) => g.rows).find((r) => r.module.id === recommendedId) : undefined;
    const recommendedCount = path.filter((e) => !e.optional).length;
    return { groups, featured, recommendedCount };
  }, [level, completedLessons, completedGames, passedQuizzes, startedModules, lastModuleId, accessOf]);
}
