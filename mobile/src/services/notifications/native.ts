// Accès à expo-notifications (SDK 58) : autorisation, programmation, taps. Notifications locales uniquement.
import * as Notifications from "expo-notifications";
import { IosAuthorizationStatus } from "expo-notifications";
import { Linking } from "react-native";

import { deepLinkToPath } from "../../lib/notifications/links";
import type { PermissionStatus } from "../../lib/notifications/permission";
import type { PlannedNotification } from "../../lib/notifications/types";

export interface PermissionInfo {
  status: PermissionStatus;
  canAskAgain: boolean;
}

function toInfo(response: Notifications.NotificationPermissionsStatus): PermissionInfo {
  const iosStatus = response.ios?.status;
  const granted =
    response.granted ||
    iosStatus === IosAuthorizationStatus.PROVISIONAL ||
    iosStatus === IosAuthorizationStatus.EPHEMERAL;
  const status: PermissionStatus = granted ? "granted" : response.status === "denied" ? "denied" : "undetermined";
  return { status, canAskAgain: response.canAskAgain };
}

export async function readPermission(): Promise<PermissionInfo> {
  return toInfo(await Notifications.getPermissionsAsync());
}

/** Demande système iOS (alertes + sons ; pas de pastille sur l'icône pour l'instant). */
export async function requestPermission(): Promise<PermissionInfo> {
  return toInfo(
    await Notifications.requestPermissionsAsync({
      ios: { allowAlert: true, allowSound: true, allowBadge: false },
    }),
  );
}

/** Réglages iOS de l'app (Réglages → Skalzy → Notifications). */
export function openSystemSettings(): void {
  void Linking.openSettings().catch(() => undefined);
}

/** App au premier plan : on affiche quand même la bannière, sans son. */
export function configureForegroundPresentation(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: false,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

/** Annule tout ce qui était programmé puis programme le plan (déclencheurs à date fixe). */
export async function applyPlan(plan: readonly PlannedNotification[]): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, sound: "default", data: { url: n.url, kind: n.kind } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date },
    });
  }
}

/** Annule tout ce qui est programmé et retire les notifications déjà affichées (« Nouveau départ »). */
export async function clearAllNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

/** Affiche une notification tout de suite (Outils de test). Un tap ouvre `url` comme une vraie notification. */
export async function presentNow(n: Pick<PlannedNotification, "id" | "kind" | "title" | "body" | "url">): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: n.id,
    content: { title: n.title, body: n.body, sound: "default", data: { url: n.url, kind: n.kind } },
    trigger: null,
  });
}

/**
 * Taps sur une notification -> chemin expo-router. Couvre aussi le lancement à froid
 * (dernière réponse lue au démarrage). Renvoie la fonction de désabonnement.
 */
export function subscribeToTaps(open: (path: string) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    open(deepLinkToPath(response.notification.request.content.data?.url));
    Notifications.clearLastNotificationResponse();
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
