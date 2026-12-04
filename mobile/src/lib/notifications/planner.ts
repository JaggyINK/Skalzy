// Planification des notifications locales : fonction pure, état -> liste à programmer.
//
// L'app l'appelle au retour au premier plan et après chaque leçon, jeu, achat ou changement de réglage,
// puis annule tout et reprogramme le résultat (services/notifications). Règles :
// - rien sans autorisation iOS, rien pour un type désactivé ;
// - rien entre 22:00 et 8:00 : une notif « après » (vies) part à 8:00, une notif « avant échéance »
//   (vies illimitées, essai) part la veille à 21:30 ;
// - au plus MAX_PER_DAY par jour (celles déjà parties aujourd'hui comptent), par priorité ;
// - formulations tirées sans répétition immédiate.
import { dayKey, type Hearts, heartsFullAt, normalizeHearts, previousDayKey, type Streak } from "../gamification";
import { type MessageContext, pickMessageIndex, renderMessage, templatesFor } from "./messages";
import {
  DAY_MS,
  ENERGY_WARNING_MS,
  HORIZON_DAYS,
  KIND_PRIORITY,
  MAX_PER_DAY,
  MIN_LEAD_MS,
  type NotificationKind,
  type NotificationPrefs,
  type PlannedNotification,
  type PlanRecord,
  QUIET_EARLIER_MINUTES,
  QUIET_END_MINUTES,
  QUIET_START_MINUTES,
  RECAP_MINUTES,
  RECAP_WEEKDAY,
  REMINDER_MAX_MINUTES,
  REMINDER_MIN_MINUTES,
  STREAK_DANGER_MINUTES,
  TRIAL_WARNING_MS,
} from "./types";
import { HOME_PATH, toDeepLink } from "./links";

export interface PlannerState {
  now: number;
  /** Autorisation iOS accordée (ou provisoire). */
  permissionGranted: boolean;
  prefs: NotificationPrefs;
  streak: Streak;
  xpByDay: Readonly<Record<string, number>>;
  /** Objectif d'XP du jour (rappel annulé s'il est atteint). */
  dailyGoalXp: number;
  hearts: Hearts;
  energyUntil: number | null;
  isPro: boolean;
  /** Fin de l'essai gratuit Pro (RevenueCat, période TRIAL), si connue. */
  trialEndsAt: number | null;
  /** Écran de la leçon en cours (chemin expo-router), ouvert par le rappel et la série en danger. */
  continuePath: string;
  /** Notifications déjà parties aujourd'hui (elles comptent dans le plafond du jour). */
  sentToday: number;
  /** Dernière formulation montrée, par type. */
  lastMessage: Partial<Record<NotificationKind, number>>;
  random?: () => number;
}

type Shift = "later" | "earlier";

interface Candidate {
  kind: NotificationKind;
  date: number;
  path: string;
  shift: Shift;
  ctx: MessageContext;
}

function atMinutes(day: Date, minutes: number): number {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(minutes / 60), minutes % 60).getTime();
}

function startOfDay(ms: number, offsetDays = 0): Date {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offsetDays);
}

export function isQuietTime(ms: number): boolean {
  const d = new Date(ms);
  const minutes = d.getHours() * 60 + d.getMinutes();
  return minutes >= QUIET_START_MINUTES || minutes < QUIET_END_MINUTES;
}

/** Sort une date des heures calmes : à 8:00 (« later ») ou la veille au soir à 21:30 (« earlier »). */
export function shiftOutOfQuietHours(ms: number, shift: Shift): number {
  if (!isQuietTime(ms)) return ms;
  const d = new Date(ms);
  const minutes = d.getHours() * 60 + d.getMinutes();
  const evening = minutes >= QUIET_START_MINUTES;
  if (shift === "later") return atMinutes(startOfDay(ms, evening ? 1 : 0), QUIET_END_MINUTES);
  return atMinutes(startOfDay(ms, evening ? 0 : -1), QUIET_EARLIER_MINUTES);
}

/** XP de la semaine (lundi -> dimanche) qui se termine le dimanche `sunday`. */
export function weekXp(xpByDay: Readonly<Record<string, number>>, sunday: Date): number {
  let total = 0;
  for (let i = 0; i < 7; i++) total += xpByDay[dayKey(startOfDay(sunday.getTime(), -i))] ?? 0;
  return total;
}

/** La série est-elle vivante mais pas encore prolongée le jour `day` ? */
function streakInDanger(streak: Streak, day: Date): boolean {
  return streak.count >= 1 && streak.lastDay === previousDayKey(day);
}

function collectCandidates(s: PlannerState): Candidate[] {
  const out: Candidate[] = [];
  const reminderMinutes = Math.min(REMINDER_MAX_MINUTES, Math.max(REMINDER_MIN_MINUTES, s.prefs.reminderMinutes));
  const lessonPath = s.continuePath || HOME_PATH;
  const todayKey = dayKey(new Date(s.now));
  const goalReachedToday = (s.xpByDay[todayKey] ?? 0) >= s.dailyGoalXp && s.dailyGoalXp > 0;
  const base: MessageContext = { streak: s.streak.count, weekXp: 0 };

  for (let offset = 0; offset < HORIZON_DAYS; offset++) {
    const day = startOfDay(s.now, offset);
    // Rappel quotidien : annulé aujourd'hui si l'objectif est atteint.
    if (!(offset === 0 && goalReachedToday)) {
      out.push({ kind: "dailyReminder", date: atMinutes(day, reminderMinutes), path: lessonPath, shift: "later", ctx: base });
    }
    // Série en danger : série >= 1 et pas encore de leçon ce jour-là (on suppose que l'app ne sera pas rouverte).
    if (streakInDanger(s.streak, day)) {
      out.push({ kind: "streakDanger", date: atMinutes(day, STREAK_DANGER_MINUTES), path: lessonPath, shift: "earlier", ctx: base });
    }
    if (day.getDay() === RECAP_WEEKDAY) {
      out.push({
        kind: "weeklyRecap",
        date: atMinutes(day, RECAP_MINUTES),
        path: "/profile",
        shift: "earlier",
        ctx: { ...base, weekXp: weekXp(s.xpByDay, day) },
      });
    }
  }

  // Vies rechargées : version gratuite seulement, et pas si les vies illimitées couvrent ce moment.
  if (!s.isPro) {
    const fullAt = heartsFullAt(normalizeHearts(s.hearts, s.now));
    const energyCovers = s.energyUntil !== null && fullAt !== null && s.energyUntil >= fullAt;
    if (fullAt !== null && !energyCovers) {
      out.push({ kind: "heartsRefilled", date: fullAt, path: HOME_PATH, shift: "later", ctx: base });
    }
    // Fin des vies illimitées : 1 h avant la fin du pack.
    if (s.energyUntil !== null && s.energyUntil > s.now) {
      out.push({ kind: "energyEnding", date: s.energyUntil - ENERGY_WARNING_MS, path: "/paywall", shift: "earlier", ctx: base });
    }
  }

  // Fin d'essai gratuit : 2 jours avant.
  if (s.trialEndsAt !== null && s.trialEndsAt > s.now) {
    out.push({ kind: "trialEnding", date: s.trialEndsAt - TRIAL_WARNING_MS, path: "/profile", shift: "earlier", ctx: base });
  }
  return out;
}

export function planNotifications(s: PlannerState): PlannedNotification[] {
  if (!s.permissionGranted) return [];
  const random = s.random ?? Math.random;
  const horizonEnd = startOfDay(s.now, HORIZON_DAYS).getTime();
  const todayKey = dayKey(new Date(s.now));

  const timed = collectCandidates(s)
    .filter((c) => s.prefs.enabled[c.kind])
    .map((c) => ({ ...c, date: shiftOutOfQuietHours(c.date, c.shift) }))
    .filter((c) => c.date >= s.now + MIN_LEAD_MS && c.date < horizonEnd);

  // Plafond par jour, par priorité puis par heure.
  const byDay = new Map<string, Candidate[]>();
  for (const c of timed) {
    const key = dayKey(new Date(c.date));
    byDay.set(key, [...(byDay.get(key) ?? []), c]);
  }
  const kept: Candidate[] = [];
  for (const [key, list] of byDay) {
    const budget = key === todayKey ? Math.max(0, MAX_PER_DAY - s.sentToday) : MAX_PER_DAY;
    list.sort((a, b) => KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind] || a.date - b.date);
    kept.push(...list.slice(0, budget));
  }
  kept.sort((a, b) => a.date - b.date);

  // Formulations : rotation par type, dans l'ordre chronologique.
  const last: Partial<Record<NotificationKind, number>> = { ...s.lastMessage };
  return kept.map((c) => {
    const count = templatesFor(c.kind, c.ctx).length;
    const messageIndex = pickMessageIndex(count, last[c.kind], random);
    last[c.kind] = messageIndex;
    const { title, body } = renderMessage(c.kind, messageIndex, c.ctx);
    return {
      id: `${c.kind}-${dayKey(new Date(c.date))}`,
      kind: c.kind,
      date: c.date,
      title,
      body,
      url: toDeepLink(c.path),
      messageIndex,
    };
  });
}

// --- Historique (plafond du jour, rotation) ---------------------------------

export interface PlanHistory {
  /** Dernier plan programmé. */
  lastPlan: readonly PlanRecord[];
  /** Notifications déjà parties (2 derniers jours). */
  sent: readonly PlanRecord[];
  lastMessage: Partial<Record<NotificationKind, number>>;
}

/**
 * Met l'historique à jour à l'instant `now` : les notifications du dernier plan dont l'heure est passée
 * sont considérées comme parties (elles comptent dans le plafond et dans la rotation).
 */
export function settleHistory(history: PlanHistory, now: number): PlanHistory {
  const delivered = history.lastPlan.filter((p) => p.date <= now);
  const sent = [...history.sent, ...delivered]
    .filter((p) => p.date > now - 2 * DAY_MS)
    .filter((p, i, all) => all.findIndex((q) => q.kind === p.kind && q.date === p.date) === i)
    .sort((a, b) => a.date - b.date);
  const lastMessage = { ...history.lastMessage };
  for (const p of delivered.sort((a, b) => a.date - b.date)) lastMessage[p.kind] = p.messageIndex;
  return { lastPlan: history.lastPlan.filter((p) => p.date > now), sent, lastMessage };
}

export function sentTodayCount(sent: readonly PlanRecord[], now: number): number {
  const today = dayKey(new Date(now));
  return sent.filter((p) => p.date <= now && dayKey(new Date(p.date)) === today).length;
}
