// Cycle de vie des notifications et du centre d'alertes.
//
// - Reprogramme (plan pur -> annuler + programmer) au démarrage, au retour au premier plan et quand
//   la progression (leçon, jeu, révision), les droits (achat, Pro), les vies / les vies illimitées (pack)
//   ou les réglages changent. Les appels sont regroupés (anti-rebond) et exécutés l'un après l'autre.
// - Alimente le journal d'alertes : badges, parrainage, vies rechargées, vies illimitées terminées.
import { AppState } from "react-native";

import { badgeAlerts, referralAlerts, timeAlerts } from "../../lib/alerts";
import { MODULES, getModule } from "../../lib/content";
import { dailyXpGoal } from "../../lib/gamification";
import { continuePath } from "../../lib/notifications/continuePath";
import { planNotifications, sentTodayCount } from "../../lib/notifications/planner";
import { isProAt } from "../../lib/pro";
import { useAccount } from "../../store/accountStore";
import { useAlerts } from "../../store/alertsStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { useNotifications } from "../../store/notificationsStore";
import { type ProgressStore, useProgress } from "../../store/progressStore";
import { useSettings } from "../../store/settingsStore";
import { applyPlan, configureForegroundPresentation, readPermission } from "./native";

const DEBOUNCE_MS = 800;
const TICK_MS = 60_000;
/** Après un changement de compte, la relecture serveur du parrainage n'est pas un « nouveau filleul ». */
const ACCOUNT_SETTLE_MS = 30_000;

const badgeOf = (moduleId: string) => {
  const m = getModule(moduleId);
  return m ? { name: m.badge.name, moduleTitle: m.title } : undefined;
};

function livesSnapshot(progress: Pick<ProgressStore, "hearts" | "energyUntil">, now: number) {
  return { hearts: progress.hearts, energyUntil: progress.energyUntil, isPro: isProAt(useEntitlements.getState(), now) };
}

async function scheduleNow(): Promise<void> {
  const now = Date.now();
  const notifications = useNotifications.getState();
  const progress = useProgress.getState();
  const entitlements = useEntitlements.getState();
  const isPro = isProAt(entitlements, now);
  const history = notifications.settledHistory(now);

  const plan = planNotifications({
    now,
    permissionGranted: notifications.permission === "granted",
    prefs: notifications.prefs,
    streak: progress.streak,
    xpByDay: progress.xpByDay,
    dailyGoalXp: dailyXpGoal(useSettings.getState().dailyMinutes),
    hearts: progress.hearts,
    energyUntil: progress.energyUntil,
    isPro,
    trialEndsAt: entitlements.proPurchased ? entitlements.trialEndsAt : null,
    continuePath: continuePath(MODULES, progress, isPro),
    sentToday: sentTodayCount(history.sent, now),
    lastMessage: history.lastMessage,
  });
  // Sans autorisation, iOS ignorerait les notifications : on vide quand même la file.
  await applyPlan(plan);
  useNotifications.getState().recordPlan(plan, history);
}

let queue: Promise<void> = Promise.resolve();
let timer: ReturnType<typeof setTimeout> | null = null;

/** Reprogramme les notifications (regroupé : plusieurs appels rapprochés = une seule planification). */
export function rescheduleNotifications(): void {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    queue = queue.then(scheduleNow).catch(() => undefined);
  }, DEBOUNCE_MS);
}

/** Relit l'autorisation iOS (elle a pu changer dans les Réglages). */
export async function refreshPermission(): Promise<void> {
  try {
    const { status, canAskAgain } = await readPermission();
    useNotifications.getState().setPermission(status, canAskAgain);
  } catch {
    // Module natif indisponible : on garde l'état connu.
  }
}

/** À appeler une fois les stores réhydratés. Renvoie la fonction de nettoyage. */
export function startNotificationsSession(): () => void {
  configureForegroundPresentation();
  const pushAlerts = useAlerts.getState().push;
  const checkTimeAlerts = () => {
    const now = Date.now();
    pushAlerts(timeAlerts(livesSnapshot(useProgress.getState(), now), now));
  };
  let accountChangedAt = Date.now();

  const unsubscribeProgress = useProgress.subscribe((state, previous) => {
    const now = Date.now();
    // L'état d'AVANT : une recharge finie avant cette modification (ex. perte d'une vie) est bien vue.
    pushAlerts([
      ...timeAlerts(livesSnapshot(previous, now), now),
      ...badgeAlerts(previous.passedQuizzes, state.passedQuizzes, badgeOf, now),
    ]);
    if (
      state.streak !== previous.streak ||
      state.xpByDay !== previous.xpByDay ||
      state.hearts !== previous.hearts ||
      state.energyUntil !== previous.energyUntil ||
      state.completedLessons !== previous.completedLessons ||
      state.startedModules !== previous.startedModules ||
      state.lastModuleId !== previous.lastModuleId
    ) {
      rescheduleNotifications();
    }
  });

  const unsubscribeEntitlements = useEntitlements.subscribe((state, previous) => {
    if (Date.now() - accountChangedAt > ACCOUNT_SETTLE_MS) pushAlerts(referralAlerts(previous, state, Date.now()));
    if (
      state.proPurchased !== previous.proPurchased ||
      state.proUntil !== previous.proUntil ||
      state.trialEndsAt !== previous.trialEndsAt ||
      state.testPro !== previous.testPro
    ) {
      rescheduleNotifications();
    }
  });

  const unsubscribeAccount = useAccount.subscribe((state, previous) => {
    if (state.userId !== previous.userId) accountChangedAt = Date.now();
  });

  const unsubscribeNotifications = useNotifications.subscribe((state, previous) => {
    if (state.prefs !== previous.prefs || state.permission !== previous.permission) rescheduleNotifications();
  });

  const unsubscribeSettings = useSettings.subscribe((state, previous) => {
    if (state.dailyMinutes !== previous.dailyMinutes) rescheduleNotifications();
  });

  const appState = AppState.addEventListener("change", (status) => {
    if (status !== "active") return;
    checkTimeAlerts();
    void refreshPermission().then(rescheduleNotifications);
  });
  const tick = setInterval(() => AppState.currentState === "active" && checkTimeAlerts(), TICK_MS);

  checkTimeAlerts();
  void refreshPermission().then(rescheduleNotifications);

  return () => {
    unsubscribeProgress();
    unsubscribeEntitlements();
    unsubscribeAccount();
    unsubscribeNotifications();
    unsubscribeSettings();
    appState.remove();
    clearInterval(tick);
    if (timer) clearTimeout(timer);
  };
}
