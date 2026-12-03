import { applyActivity, displayStreak, HEART_REGEN_MS, levelInfo, loseHeart, MAX_HEARTS, normalizeHearts } from "../lib/gamification";
import { parseInline, parseMarkdown } from "../lib/markdown";

describe("série", () => {
  const d = (s: string) => new Date(`${s}T12:00:00`);
  it("augmente d'un jour sur l'autre, repart à 1 après un trou", () => {
    let streak = applyActivity({ count: 0, lastDay: null }, d("2026-12-01"));
    streak = applyActivity(streak, d("2026-12-01"));
    expect(streak.count).toBe(1);
    streak = applyActivity(streak, d("2026-12-02"));
    expect(streak.count).toBe(2);
    expect(displayStreak(streak, d("2026-12-03"))).toBe(2);
    expect(displayStreak(streak, d("2026-12-04"))).toBe(0);
    expect(applyActivity(streak, d("2026-12-05")).count).toBe(1);
  });
});

describe("cœurs", () => {
  it("se rechargent avec le temps", () => {
    let h = { count: MAX_HEARTS, updatedAt: 0 };
    h = loseHeart(h, 1000);
    h = loseHeart(h, 2000);
    expect(h.count).toBe(MAX_HEARTS - 2);
    expect(normalizeHearts(h, 1000 + HEART_REGEN_MS).count).toBe(MAX_HEARTS - 1);
    expect(normalizeHearts(h, 1000 + 10 * HEART_REGEN_MS).count).toBe(MAX_HEARTS);
  });
});

it("niveaux", () => {
  expect(levelInfo(0).level).toBe(1);
  expect(levelInfo(250)).toEqual({ level: 3, current: 50, needed: 100 });
});

describe("markdown léger", () => {
  it("gras et listes", () => {
    expect(parseInline("a **b** c")).toEqual([
      { text: "a ", bold: false },
      { text: "b", bold: true },
      { text: " c", bold: false },
    ]);
    const blocks = parseMarkdown("Intro :\n- un\n- **deux**\n\nFin");
    expect(blocks.map((b) => b.kind)).toEqual(["paragraph", "list", "paragraph"]);
  });
});
