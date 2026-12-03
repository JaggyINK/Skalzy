// Types et constantes des notifications locales (logique pure, sans expo-notifications).

export type NotificationKind =
  | "dailyReminder"
  | "streakDanger"
  | "heartsRefilled"
  | "energyEnding"
  | "weeklyRecap"
  | "trialEnding";

/** Ordre d'affichage dans les réglages. */
export const NOTIFICATION_KINDS: readonly NotificationKind[] = [
  "dailyReminder",
  "streakDanger",
  "heartsRefilled",
  "energyEnding",
  "weeklyRecap",
  "trialEnding",
];

/**
 * Priorité quand plus de MAX_PER_DAY notifications tombent le même jour (plus petit = gardé d'abord).
 * L'essai qui se termine et la série en danger passent avant le reste ; le récap hebdo passe avant
 * le rappel quotidien (une fois par semaine seulement).
 */
export const KIND_PRIORITY: Record<NotificationKind, number> = {
  trialEnding: 0,
  streakDanger: 1,
  weeklyRecap: 2,
  dailyReminder: 3,
  heartsRefilled: 4,
  energyEnding: 5,
};

export interface NotificationPrefs {
  enabled: Record<NotificationKind, boolean>;
  /** Heure du rappel quotidien, en minutes depuis minuit (19:00 = 1140). */
  reminderMinutes: number;
}

export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;

/** Plafond de notifications par jour, tous types confondus. */
export const MAX_PER_DAY = 2;
/** Heures calmes : rien entre 22:00 (inclus) et 8:00 (exclu). */
export const QUIET_START_MINUTES = 22 * 60;
export const QUIET_END_MINUTES = 8 * 60;
/** Une notification « avant échéance » repoussée par les heures calmes part la veille à cette heure. */
export const QUIET_EARLIER_MINUTES = 21 * 60 + 30;

export const DEFAULT_REMINDER_MINUTES = 19 * 60;
/** Plage proposée pour le rappel quotidien (hors heures calmes), par pas de 30 min. */
export const REMINDER_MIN_MINUTES = 8 * 60;
export const REMINDER_MAX_MINUTES = 21 * 60 + 30;
export const REMINDER_STEP_MINUTES = 30;

export const STREAK_DANGER_MINUTES = 21 * 60;
/** Dimanche (Date#getDay). */
export const RECAP_WEEKDAY = 0;
export const RECAP_MINUTES = 18 * 60;
export const ENERGY_WARNING_MS = HOUR_MS;
export const TRIAL_WARNING_MS = 2 * DAY_MS;
/** Fenêtre de planification (iOS garde au plus 64 notifications locales en attente). */
export const HORIZON_DAYS = 7;
/** Délai minimal avant une notification (évite d'en programmer une « tout de suite »). */
export const MIN_LEAD_MS = MINUTE_MS;

export const DEFAULT_PREFS: NotificationPrefs = {
  enabled: {
    dailyReminder: true,
    streakDanger: true,
    heartsRefilled: true,
    energyEnding: true,
    weeklyRecap: true,
    trialEnding: true,
  },
  reminderMinutes: DEFAULT_REMINDER_MINUTES,
};

export interface PlannedNotification {
  /** Identifiant stable (type + jour), utilisé comme identifiant iOS. */
  id: string;
  kind: NotificationKind;
  /** Date de déclenchement (ms). */
  date: number;
  title: string;
  body: string;
  /** Deep link ouvert quand on touche la notification (skalzy://…). */
  url: string;
  /** Formulation tirée (rotation sans répétition immédiate). */
  messageIndex: number;
}

/** Trace d'une notification programmée, gardée pour le plafond du jour et la rotation. */
export interface PlanRecord {
  kind: NotificationKind;
  date: number;
  messageIndex: number;
}

/** « 19:00 » à partir de minutes depuis minuit. */
export function formatMinutes(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** Ramène l'heure du rappel dans la plage autorisée, au pas de 30 min. */
export function clampReminderMinutes(minutes: number): number {
  const stepped = Math.round(minutes / REMINDER_STEP_MINUTES) * REMINDER_STEP_MINUTES;
  return Math.min(REMINDER_MAX_MINUTES, Math.max(REMINDER_MIN_MINUTES, stepped));
}
