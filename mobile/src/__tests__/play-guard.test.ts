import { gamesOf } from "../features/games/engine";
import { MODULES } from "../lib/content";
import { moduleAccess } from "../lib/freemium";
import { playDecision } from "../lib/playGuard";

const module = MODULES.find((m) => gamesOf(m).length > 0)!;
const game = gamesOf(module)[0];
const empty = { completedLessons: {}, passedQuizzes: {}, completedGames: {} };
const allLessons = { ...empty, completedLessons: Object.fromEntries(module.lessons.map((l) => [l.id, {}])) };

describe("accès aux écrans de jeu (liens directs skalzy://lesson, skalzy://game)", () => {
  it("module payant : paywall ; place gratuite pas encore choisie : passer par l'écran du module", () => {
    expect(playDecision(module, { kind: "lesson" }, empty, moduleAccess(module.id, ["a", "b", "c"], false))).toBe("paywall");
    expect(playDecision(module, { kind: "lesson" }, empty, moduleAccess(module.id, [], false))).toBe("module");
  });

  it("module ouvert : leçons libres, quiz et jeux seulement une fois débloqués", () => {
    const open = moduleAccess(module.id, [module.id], false);
    expect(playDecision(module, { kind: "lesson" }, empty, open)).toBe("play");
    expect(playDecision(module, { kind: "quiz" }, empty, open)).toBe("module");
    expect(playDecision(module, { kind: "quiz" }, allLessons, open)).toBe("play");
    expect(playDecision(module, { kind: "game", game }, empty, open)).toBe("module");
    expect(playDecision(module, { kind: "game", game }, allLessons, open)).toBe("play");
  });

  it("Pro : tout module est ouvert", () => {
    expect(playDecision(module, { kind: "lesson" }, empty, moduleAccess(module.id, ["a", "b", "c"], true))).toBe("play");
  });
});
