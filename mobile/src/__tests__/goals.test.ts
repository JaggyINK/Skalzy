import { ICONS } from "../icons/icons.generated";
import { getModule } from "../lib/content";
import { getGoal, GOALS, goalLessons, goalModuleIds, goalProgress } from "../lib/goals";
import { THEMES } from "../theme/themes";

describe("thèmes et objectifs", () => {
  it("propose 8 à 10 objectifs aux identifiants uniques", () => {
    expect(GOALS.length).toBeGreaterThanOrEqual(8);
    expect(GOALS.length).toBeLessThanOrEqual(10);
    expect(new Set(GOALS.map((g) => g.id)).size).toBe(GOALS.length);
  });

  it.each(GOALS.map((g) => [g.id, g] as const))("%s : textes, icône et couleur valides", (_, goal) => {
    expect(goal.title.length).toBeGreaterThan(0);
    expect(goal.subtitle.length).toBeGreaterThan(0);
    expect(goal.intro.split(/[.!?](\s|$)/).filter((s) => s.trim().length > 1).length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(ICONS)).toContain(goal.icon);
    expect(THEMES.menthe.colors[goal.accent]).toMatch(/^#/);
  });

  it.each(GOALS.map((g) => [g.id, g] as const))("%s : 4 à 8 leçons existantes, sans doublon, sur 2 modules ou plus", (_, goal) => {
    expect(goal.lessons.length).toBeGreaterThanOrEqual(4);
    expect(goal.lessons.length).toBeLessThanOrEqual(8);
    for (const { moduleId, lessonId } of goal.lessons) {
      const module = getModule(moduleId);
      expect([moduleId, module?.id]).toEqual([moduleId, moduleId]);
      expect([lessonId, module?.lessons.some((l) => l.id === lessonId)]).toEqual([lessonId, true]);
    }
    expect(new Set(goal.lessons.map((r) => r.lessonId)).size).toBe(goal.lessons.length);
    expect(goalModuleIds(goal).length).toBeGreaterThanOrEqual(2);
    expect(goalLessons(goal)).toHaveLength(goal.lessons.length);
  });

  it("calcule la progression et la prochaine leçon depuis les leçons terminées", () => {
    const goal = GOALS[0];
    expect(goalProgress(goal, {})).toEqual({ done: 0, total: goal.lessons.length, nextIndex: 0 });
    const done = { [goal.lessons[0].lessonId]: 1, [goal.lessons[2].lessonId]: 1 };
    expect(goalProgress(goal, done)).toEqual({ done: 2, total: goal.lessons.length, nextIndex: 1 });
    const all = Object.fromEntries(goal.lessons.map((r) => [r.lessonId, 1]));
    expect(goalProgress(goal, all).nextIndex).toBeUndefined();
  });

  it("retrouve un objectif par son identifiant", () => {
    expect(getGoal(GOALS[1].id)).toBe(GOALS[1]);
    expect(getGoal("inconnu")).toBeUndefined();
    expect(getGoal(undefined)).toBeUndefined();
  });
});
