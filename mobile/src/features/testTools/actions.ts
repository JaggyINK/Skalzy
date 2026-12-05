// Actions des Outils de test. Chacune renvoie le message du toast de résultat (jamais d'exception).
// Elles n'existent que pour tester l'app : l'écran qui les appelle n'est disponible que si TEST_TOOLS_ENABLED.
import Constants from "expo-constants";

import { FREE_MODULE_LIMIT } from "../../lib/freemium";
import { dayKey, ENERGY_24H_MS, extendEnergy, MAX_HEARTS } from "../../lib/gamification";
import { addDays, dayRange } from "../../lib/motivation/days";
import { renderMessage } from "../../lib/notifications/messages";
import { HOME_PATH, toDeepLink } from "../../lib/notifications/links";
import { NOTIFICATION_KINDS, type NotificationKind } from "../../lib/notifications/types";
import { presentNow, requestPermission } from "../../services/notifications/native";
import { purchasesMode } from "../../services/purchases";
import { startFresh } from "../../services/reset";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useAccount } from "../../store/accountStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { useNotifications } from "../../store/notificationsStore";
import { useProgress } from "../../store/progressStore";
import { usePuffy } from "../../store/puffyStore";
import { parisDay } from "../../lib/puffy/care";

export type ToolResult = { ok: boolean; message: string };

const done = (message: string): ToolResult => ({ ok: true, message });
const failed = (message: string): ToolResult => ({ ok: false, message });

// --- Pro ----------------------------------------------------------------------------------------

export function setTestPro(on: boolean): ToolResult {
  useEntitlements.getState().setTestPro(on);
  return done(on ? "Skalzy Pro (test) activé" : "Skalzy Pro (test) désactivé");
}

// --- Nouveau départ -----------------------------------------------------------------------------

export async function freshStart(options: { resetRemote: boolean }): Promise<ToolResult> {
  const outcome = await startFresh(options);
  if (!outcome.ok) return failed(outcome.message);
  return done(outcome.signedOut ? "Tout est effacé, compte déconnecté. Bienvenue !" : "Tout est effacé. Bienvenue !");
}

// --- Vies ---------------------------------------------------------------------------------------

export function emptyLives(): ToolResult {
  useProgress.setState({ hearts: { count: 0, updatedAt: Date.now() }, energyUntil: null });
  return done("0 vie, vies illimitées coupées");
}

export function refillLives(): ToolResult {
  useProgress.setState({ hearts: { count: MAX_HEARTS, updatedAt: Date.now() } });
  return done(`${MAX_HEARTS} vies, recharge terminée`);
}

export function activateEnergy24h(): ToolResult {
  const now = Date.now();
  useProgress.setState((s) => ({ energyUntil: extendEnergy(s.energyUntil, ENERGY_24H_MS, now) }));
  return done("Vies illimitées 24 h activées");
}

// --- Gemmes -------------------------------------------------------------------------------------

/** Mode serveur : le solde est sur le compte (spend_gems / claim_gems), on ne peut pas le modifier ici. */
export function gemsAreServerSide(): boolean {
  return useAccount.getState().userId !== null && useProgress.getState().gemsMode === "server";
}

export function addGems(amount = 500): ToolResult {
  if (gemsAreServerSide()) {
    return failed("Impossible : sur ce compte, les gemmes sont gérées par le serveur. Déconnecte-toi pour tester en local.");
  }
  useProgress.getState().applyWallet({ gems: useProgress.getState().gems + amount });
  return done(`+${amount} gemmes ajoutées`);
}

// --- Modules ------------------------------------------------------------------------------------

export function unlockAllModules(): ToolResult {
  useEntitlements.getState().setTestModulesUnlocked(true);
  return done("Tous les modules sont ouverts");
}

/** Limite gratuite rétablie : seuls les 3 premiers modules démarrés restent ouverts. */
export function restoreModuleLimit(): ToolResult {
  useEntitlements.getState().setTestModulesUnlocked(false);
  useProgress.setState((s) => ({ startedModules: s.startedModules.slice(0, FREE_MODULE_LIMIT) }));
  return done(`Limite remise à ${FREE_MODULE_LIMIT} modules gratuits`);
}

// --- Série --------------------------------------------------------------------------------------

/** Série de `days` jours, prolongée aujourd'hui (Puffy gonflé dès 7 jours). */
export function setStreak(days: number): ToolResult {
  const today = dayKey(new Date());
  useProgress.setState((s) => ({
    streak: { count: days, lastDay: today },
    streakLoss: null,
    streakNotice: null,
    activeDays: [...new Set([...s.activeDays, ...dayRange(addDays(today, -(days - 1)), today)])].sort(),
    learning: { ...s.learning, bestStreak: Math.max(s.learning.bestStreak, days) },
  }));
  return done(`Série réglée à ${days} jours`);
}

/**
 * Journée manquée : la série s'arrête avant-hier, puis la règle normale s'applique (gel consommé s'il en reste,
 * sinon série perdue, réparable 48 h).
 */
export function simulateMissedDay(): ToolResult {
  const { streak } = useProgress.getState();
  if (streak.count <= 0) return failed("Pas de série en cours : règle d'abord la série à 7 jours.");
  const today = dayKey(new Date());
  const yesterday = addDays(today, -1);
  useProgress.setState((s) => ({
    streak: { count: s.streak.count, lastDay: addDays(today, -2) },
    streakLoss: null,
    streakNotice: null,
    protectedDays: s.protectedDays.filter((d) => d !== yesterday),
    activeDays: s.activeDays.filter((d) => d !== yesterday && d !== today),
  }));
  const event = useProgress.getState().checkStreak();
  if (event?.kind === "frozen") return done(`Journée manquée : un gel a sauvé la série (${event.freezesLeft} restant)`);
  if (event?.kind === "lost") return done(`Journée manquée : série de ${event.count} jours perdue`);
  return failed("La série n'a pas changé.");
}

// --- Notifications ------------------------------------------------------------------------------

const KIND_PATH: Record<NotificationKind, string> = {
  dailyReminder: HOME_PATH,
  streakDanger: HOME_PATH,
  heartsRefilled: HOME_PATH,
  energyEnding: "/paywall",
  weeklyRecap: "/profile",
  trialEnding: "/profile",
};

/** Une notification de chaque type, tout de suite (l'autorisation iOS est demandée si besoin). */
export async function sendTestNotifications(): Promise<ToolResult> {
  try {
    const permission = await requestPermission();
    useNotifications.getState().setPermission(permission.status, permission.canAskAgain);
    if (permission.status !== "granted") {
      return failed("Notifications refusées : autorise-les dans Réglages → Skalzy → Notifications.");
    }
    const progress = useProgress.getState();
    const weekXp = Object.values(progress.xpByDay).reduce((sum, xp) => sum + xp, 0);
    const ctx = { streak: Math.max(1, progress.streak.count), weekXp: Math.max(1, weekXp) };
    const stamp = Date.now();
    for (const kind of NOTIFICATION_KINDS) {
      const { title, body } = renderMessage(kind, 0, ctx);
      await presentNow({ id: `test-${kind}-${stamp}`, kind, title, body, url: toDeepLink(KIND_PATH[kind]) });
    }
    return done(`${NOTIFICATION_KINDS.length} notifications envoyées`);
  } catch {
    return failed("Notifications indisponibles sur cet appareil.");
  }
}

// --- État technique -----------------------------------------------------------------------------

export interface TechInfoRow {
  label: string;
  value: string;
}

export function appVersionLabel(): string {
  const version = Constants.expoConfig?.version ?? "?";
  const build = Constants.expoConfig?.ios?.buildNumber;
  return build ? `${version} (${build})` : version;
}

export function techInfo({ userId, serverGems }: { userId: string | null; serverGems: boolean }): TechInfoRow[] {
  return [
    { label: "Version", value: Constants.expoConfig?.version ?? "?" },
    { label: "Build", value: Constants.expoConfig?.ios?.buildNumber ?? "?" },
    { label: "Environnement", value: __DEV__ ? "développement" : "release" },
    { label: "Supabase", value: isSupabaseConfigured ? "configuré" : "non configuré (invité)" },
    { label: "RevenueCat", value: purchasesMode },
    { label: "Id utilisateur", value: userId ?? "invité (aucun compte)" },
    { label: "Gemmes", value: serverGems ? "serveur" : "locales" },
  ];
}

// --- Compagnon Puffy ----------------------------------------------------------------------------

/** Puffy affamé (dernier repas il y a 3 jours) : malus du coffre visible. */
export function starvePuffy(): ToolResult {
  const day = addDays(parisDay(new Date()), -3);
  usePuffy.getState().setCareForTests({ lastFedDay: day, sinceDay: day });
  return done("Puffy est affamé (dernier repas il y a 3 jours)");
}

/** Question surprise de nouveau possible tout de suite (compteur du jour remis à zéro). */
export function resetSurprises(): ToolResult {
  usePuffy.getState().setCareForTests({ surprisesToday: { day: null, count: 0 }, lastSurpriseAt: null });
  if (!useProgress.getState().lastModuleId) useProgress.getState().rememberModule("m01-bienvenue");
  return done("Question surprise : elle apparaîtra sur l'accueil");
}

/** Aperçu d'une forme évoluée (null : la vraie forme). */
export function previewEvolution(stage: number | null): ToolResult {
  usePuffy.getState().setPreviewStage(stage);
  return done(stage === null ? "Forme réelle de Puffy" : `Aperçu de la forme ${stage}`);
}
