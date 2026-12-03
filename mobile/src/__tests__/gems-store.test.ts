// progressStore : en invité, les gemmes restent locales (inchangé) ; sur un compte (mode serveur), chaque gain
// est affiché tout de suite au barème serveur et part en réclamation, APRÈS l'écriture locale de la leçon.
import type { GemClaim } from "../lib/motivation/claims";
import { setGemClaimsListener, useProgress } from "../store/progressStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const LESSON = "01-bienvenue-l1";

describe("progressStore : gemmes locales ou serveur", () => {
  let emitted: { claims: GemClaim[]; lessonSaved: boolean }[] = [];
  let unsubscribe: () => void = () => {};

  beforeEach(() => {
    useProgress.getState().reset();
    useProgress.getState().applyWallet({ gemsMode: "local", gems: 0 });
    emitted = [];
    unsubscribe = setGemClaimsListener((claims) =>
      emitted.push({ claims, lessonSaved: claims.every((c) => c.source !== "lesson" || c.ref.split("@")[0] in useProgress.getState().completedLessons) }),
    );
  });
  afterEach(() => unsubscribe());

  it("invité : barème local, aucune réclamation", () => {
    const summary = useProgress.getState().completeLesson({ lessonId: LESSON, xp: 15, mistakes: 0 });
    expect(summary.gems).toBe(10);
    expect(useProgress.getState().gems).toBe(10);
    expect(emitted).toEqual([]);
  });

  it("compte : affichage optimiste + réclamations émises après l'écriture de la leçon", () => {
    useProgress.getState().applyWallet({ gemsMode: "server", gems: 40 });
    const summary = useProgress.getState().completeLesson({ lessonId: LESSON, xp: 15, mistakes: 0 });
    expect(summary.gems).toBe(10);
    expect(useProgress.getState().gems).toBe(50);
    expect(emitted).toHaveLength(1);
    expect(emitted[0].lessonSaved).toBe(true);
    expect(emitted[0].claims.map((c) => c.id)).toEqual([`lesson|${LESSON}`, `perfect_lesson|${LESSON}`]);

    // Leçon rejouée : nouvelle référence de tentative, jamais la même.
    useProgress.getState().completeLesson({ lessonId: LESSON, xp: 15, mistakes: 1 });
    const replay = emitted[1].claims[0];
    expect(replay.ref).toMatch(new RegExp(`^${LESSON}@[0-9a-f-]{36}$`));
  });

  it("compte : quiz rejoué et entraînement sans gain serveur (pas d'affichage trompeur)", () => {
    useProgress.getState().applyWallet({ gemsMode: "server", gems: 0 });
    useProgress.getState().completeQuiz({ moduleId: "01-bienvenue", xp: 30, score: 0.9, passed: true });
    // Les quêtes du jour (tirées selon la date) peuvent se terminer : on les met de côté.
    const questGems = () => emitted.flatMap((e) => e.claims).filter((c) => c.source === "quest").reduce((n, c) => n + c.amount, 0);
    const before = questGems();
    const replay = useProgress.getState().completeQuiz({ moduleId: "01-bienvenue", xp: 30, score: 0.9, passed: true });
    expect(replay.gems).toBe(questGems() - before);
    const beforeTraining = questGems();
    const training = useProgress.getState().completeTraining({ correct: 5 });
    expect(training.gems).toBe(questGems() - beforeTraining);
    expect(emitted.flatMap((e) => e.claims).filter((c) => c.source !== "quest").map((c) => c.source)).toEqual(["quiz_first"]);
    expect(useProgress.getState().gems).toBe(20 + questGems());
  });

  it("réinitialiser la progression sur un compte ne touche pas au solde serveur", () => {
    useProgress.getState().applyWallet({ gemsMode: "server", gems: 120 });
    useProgress.getState().reset();
    expect(useProgress.getState()).toMatchObject({ gemsMode: "server", gems: 120, xp: 0 });
  });
});
