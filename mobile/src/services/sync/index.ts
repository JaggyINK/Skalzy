// Branchement réel du moteur de synchro sur les stores et le client Supabase.
//
// Déclencheurs : démarrage (session relue), retour au premier plan, fin de leçon / quiz / mini-jeu / révision
// (changement d'XP ou de progression), changement de thème / objectif / rythme, et toute opération ajoutée
// à la file (pseudo, code de parrainage...). Hors ligne, la file attend et se relance toute seule.
import { AppState } from "react-native";

import { REDEEM_ERROR_TEXT } from "../../lib/referral";
import { useAccount } from "../../store/accountStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { type ProgressData, useProgress } from "../../store/progressStore";
import { useSettings } from "../../store/settingsStore";
import { supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { createSyncEngine } from "./engine";
import { toMs } from "./mapping";
import type { LocalState } from "./merge";

/** Pendant l'application d'une fusion, les changements de store ne relancent pas de synchro. */
let applying = false;

const maxNullable = (a: number | null, b: number | null) => (a === null ? b : b === null ? a : Math.max(a, b));

export const syncEngine = createSyncEngine({
  client: supabase,
  now: () => Date.now(),
  getUserId: () => useAccount.getState().userId,
  getQueue: () => useAccount.getState().queue,
  setQueue: (queue) => useAccount.getState().setQueue(queue),
  getBase: () => useAccount.getState().base,
  setBase: (base) => useAccount.getState().setBase(base),
  getLocal: (): LocalState => {
    const p = useProgress.getState();
    const s = useSettings.getState();
    return {
      progress: {
        completedLessons: p.completedLessons,
        completedGames: p.completedGames,
        startedModules: p.startedModules,
        lastModuleId: p.lastModuleId,
        passedQuizzes: p.passedQuizzes,
        xp: p.xp,
        xpByDay: p.xpByDay,
        streak: p.streak,
        hearts: p.hearts,
        reviewLog: p.reviewLog,
        missedExercises: p.missedExercises,
      },
      settings: { themeId: s.themeId, goal: s.goal, dailyMinutes: s.dailyMinutes },
    };
  },
  applyMerged: (local, serverEnergyUntil) => {
    applying = true;
    try {
      useProgress.setState((state) => ({
        ...local.progress,
        // Énergie : lue sur le serveur ; on garde un achat local plus long (achats encore simulés).
        energyUntil: maxNullable(state.energyUntil, serverEnergyUntil),
      }));
      useSettings.setState(local.settings);
    } finally {
      applying = false;
    }
  },
  onProfile: (profile) => {
    useAccount.getState().setProfile({
      pseudo: profile.pseudo,
      referralCode: profile.referral_code,
      proUntil: toMs(profile.pro_until),
      energyUntil: toMs(profile.energy_until),
      referredBy: profile.referred_by,
      createdAt: toMs(profile.created_at),
    });
    useEntitlements.getState().applyServerProUntil(toMs(profile.pro_until));
  },
  onReferralCount: (count) => {
    useAccount.getState().setReferralCount(count);
    useEntitlements.setState({ creditedReferrals: count });
  },
  onRedeemResult: (code, result) => {
    useEntitlements.getState().confirmRedeem(code, result);
    if (!result.ok && result.error !== "already_redeemed" && result.error !== "server") {
      useAccount.getState().setNotice(`Ton code ${code} n'a pas été validé. ${REDEEM_ERROR_TEXT[result.error]}`);
    }
  },
  setStatus: (status) => useAccount.getState().setSyncStatus(status),
  onSynced: (at) => useAccount.getState().markSynced(at),
  isNetworkError,
  log: (message, error) => {
    if (__DEV__) console.warn(message, error);
  },
});

const PROGRESS_TRIGGERS: (keyof ProgressData)[] = [
  "xp",
  "completedLessons",
  "completedGames",
  "passedQuizzes",
  "startedModules",
  "reviewLog",
];

/** Branche les déclencheurs. À appeler une fois, après la réhydratation des stores. */
export function startSyncTriggers(): () => void {
  if (!supabase) return () => {};

  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active" && useAccount.getState().userId) syncEngine.request();
  });

  const unsubProgress = useProgress.subscribe((state, prev) => {
    if (applying || !useAccount.getState().userId) return;
    if (PROGRESS_TRIGGERS.some((key) => state[key] !== prev[key])) syncEngine.request();
  });

  const unsubSettings = useSettings.subscribe((state, prev) => {
    if (applying || !useAccount.getState().userId) return;
    if (state.themeId !== prev.themeId || state.goal !== prev.goal || state.dailyMinutes !== prev.dailyMinutes) {
      syncEngine.request();
    }
  });

  // Opérations ajoutées ailleurs (parrainage, pseudo) : on lance la file.
  const unsubQueue = useAccount.subscribe((state, prev) => {
    if (state.userId && state.queue.length > prev.queue.length) syncEngine.kick();
  });

  return () => {
    appState.remove();
    unsubProgress();
    unsubSettings();
    unsubQueue();
    syncEngine.dispose();
  };
}
