// Cycle de vie de la motivation (gels de série, trophées) : à démarrer une fois les stores relus.
//
// - Au démarrage, au retour au premier plan et chaque minute (passage de minuit) : jours manqués ->
//   gel consommé ou série perdue (idempotent), avec une alerte et le message de Puffy sur l'accueil.
// - À chaque progression (XP, leçons, jeux, quiz, révisions, série) ou nouveau filleul : nouveaux paliers
//   de trophées -> gemmes, alerte et petite célébration (confettis).
import { AppState } from "react-native";

import { streakAlerts, trophyAlerts } from "../../lib/alerts";
import { MODULES } from "../../lib/content";
import { trophyMetrics } from "../../lib/motivation/metrics";
import { useAlerts } from "../../store/alertsStore";
import { useCelebrations } from "../../store/celebrationsStore";
import { isProAt, useEntitlements } from "../../store/entitlementsStore";
import { canFeed } from "../../lib/puffy/care";
import { type ProgressStore, useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";

const TICK_MS = 60_000;
const MODULE_IDS = MODULES.map((m) => m.id);

const TROPHY_TRIGGERS: (keyof ProgressStore)[] = ["xp", "streak", "completedLessons", "completedGames", "passedQuizzes", "learning", "activeDays", "outfits", "xpByDay"];

function evaluateTrophies(): void {
  const p = useProgress.getState();
  const metrics = trophyMetrics({
    xp: p.xp,
    streakCount: p.streak.count,
    learning: p.learning,
    completedLessons: p.completedLessons,
    completedGames: p.completedGames,
    passedQuizzes: p.passedQuizzes,
    moduleIds: MODULE_IDS,
    referrals: useEntitlements.getState().creditedReferrals,
    modules: MODULES,
    activeDays: p.activeDays,
    xpByDay: p.xpByDay,
    outfits: p.outfits.length,
    puffy: usePuffy.getState().care,
  });
  const fresh = p.unlockTrophies(metrics);
  if (fresh.length === 0) return;
  useAlerts.getState().push(trophyAlerts(fresh, Date.now()));
  useCelebrations.getState().push(fresh);
}

/** Pro avec « Nourrir Puffy automatiquement » : son repas du jour est offert. */
function autoFeedPuffy(): void {
  const puffy = usePuffy.getState();
  puffy.ensureStarted();
  if (!puffy.autoFeedPro || !isProAt(useEntitlements.getState(), Date.now())) return;
  if (canFeed(puffy.care, new Date())) puffy.markFed();
}

export function startMotivationSession(): () => void {
  const checkStreak = () => {
    useProgress.getState().checkStreak();
    autoFeedPuffy();
  };

  const unsubProgress = useProgress.subscribe((state, previous) => {
    if (state.streakNotice && state.streakNotice !== previous.streakNotice) {
      useAlerts.getState().push(streakAlerts(state.streakNotice, Date.now()));
    }
    if (TROPHY_TRIGGERS.some((key) => state[key] !== previous[key])) evaluateTrophies();
  });
  const unsubPuffy = usePuffy.subscribe((state, previous) => {
    if (state.care !== previous.care) evaluateTrophies();
  });
  const unsubEntitlements = useEntitlements.subscribe((state, previous) => {
    if (state.creditedReferrals !== previous.creditedReferrals) evaluateTrophies();
  });
  const appState = AppState.addEventListener("change", (status) => status === "active" && checkStreak());
  const tick = setInterval(() => AppState.currentState === "active" && checkStreak(), TICK_MS);

  checkStreak();
  evaluateTrophies();

  return () => {
    unsubProgress();
    unsubPuffy();
    unsubEntitlements();
    appState.remove();
    clearInterval(tick);
  };
}
