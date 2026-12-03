// Scénarios de vies pour le développement et les captures (EXPO_PUBLIC_DEV_LIVES), jamais en production.
import { MODULES } from "../../lib/content";
import { useProgress } from "../../store/progressStore";

export type DevLivesScenario = "empty" | "energy" | "pack";

export function applyDevLivesScenario(scenario: string) {
  const now = Date.now();
  const state = useProgress.getState();
  // Au moins une leçon faite, pour que la révision soit possible.
  const first = MODULES[0]?.lessons[0];
  const completedLessons =
    first && Object.keys(state.completedLessons).length === 0
      ? { [first.id]: { completedAt: new Date(now).toISOString(), bestMistakes: 2 } }
      : state.completedLessons;
  switch (scenario as DevLivesScenario) {
    case "empty":
      // 0 vie, la prochaine dans 3 h 12.
      useProgress.setState({ completedLessons, hearts: { count: 0, updatedAt: now - 48 * 60_000 }, energyUntil: null });
      break;
    case "energy":
      useProgress.setState({ completedLessons, energyUntil: now + 23 * 3_600_000 + 12 * 60_000 });
      break;
    case "pack":
      useProgress.setState({ completedLessons, hearts: { count: 17, updatedAt: now }, energyUntil: null });
      break;
  }
}
