// Centre d'alertes : journal local d'événements de l'app (logique pure, synchronisable plus tard).
import { type Hearts, heartsFullAt, normalizeHearts } from "./gamification";
import type { StreakEvent } from "./motivation/streakGuard";
import { getTrophy, type NewTrophy, TIER_NAMES } from "./motivation/trophies";
import { DAY_MS, HOUR_MS, MINUTE_MS } from "./notifications/types";
import type { IconName } from "../icons/icons.generated";

export type AlertKind =
  | "badge"
  | "referral"
  | "proDays"
  | "heartsRefilled"
  | "energyEnded"
  | "trophy"
  | "streakFrozen"
  | "streakLost"
  | "leaguePromoted"
  | "leagueRelegated"
  | "friendRequest";

export interface AppAlert {
  /** Identifiant stable (déduplication). */
  id: string;
  kind: AlertKind;
  title: string;
  body: string;
  /** Moment de l'événement (ms). */
  at: number;
  read: boolean;
  /** Écran à ouvrir (chemin expo-router). */
  path?: string;
}

export const ALERT_ICONS: Record<AlertKind, IconName> = {
  badge: "badge",
  referral: "gift",
  proDays: "star",
  heartsRefilled: "heart",
  energyEnded: "bolt",
  trophy: "trophy",
  streakFrozen: "ice-cube",
  streakLost: "heart-broken",
  leaguePromoted: "rocket",
  leagueRelegated: "lifebuoy",
  friendRequest: "handshake",
};

/**
 * Retire les emojis d'un texte (alertes enregistrées par une version précédente de l'app,
 * qui en mettait dans les titres) : l'interface n'affiche que les icônes maison.
 */
export function withoutEmoji(text: string): string {
  return text
    .replace(/(\d)\s*\u{1F48E}/gu, "$1 gemmes")
    .replace(/\s*\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*/gu, "")
    .replace(/\uFE0F/g, "")
    .trim();
}

export const MAX_ALERTS = 50;
const MAX_KNOWN_IDS = 200;
/** Les événements calculés après coup (vies, vies illimitées) ne remontent pas au-delà. */
export const TIME_ALERT_WINDOW_MS = 7 * DAY_MS;

export interface AlertLog {
  alerts: AppAlert[];
  /** Identifiants déjà vus (même s'ils ont été retirés du journal). */
  knownIds: string[];
}

/** Ajoute des alertes sans doublon, les plus récentes d'abord, MAX_ALERTS au plus. */
export function addAlerts(log: AlertLog, incoming: readonly Omit<AppAlert, "read">[]): AlertLog {
  const known = new Set(log.knownIds);
  const fresh = incoming.filter((a) => !known.has(a.id) && (known.add(a.id), true));
  if (fresh.length === 0) return log;
  const alerts = [...fresh.map((a) => ({ ...a, read: false })), ...log.alerts].sort((a, b) => b.at - a.at).slice(0, MAX_ALERTS);
  return { alerts, knownIds: [...known].slice(-MAX_KNOWN_IDS) };
}

export function markAllRead(alerts: readonly AppAlert[]): AppAlert[] {
  return alerts.some((a) => !a.read) ? alerts.map((a) => (a.read ? a : { ...a, read: true })) : (alerts as AppAlert[]);
}

export function unreadCount(alerts: readonly AppAlert[]): number {
  return alerts.reduce((n, a) => n + (a.read ? 0 : 1), 0);
}

/** « 9+ » au-delà de 9. */
export function badgeLabel(count: number): string {
  return count > 9 ? "9+" : String(count);
}

export interface LivesSnapshot {
  hearts: Hearts;
  energyUntil: number | null;
  isPro: boolean;
}

/**
 * Événements liés au temps, déduits de l'état (à appeler avec l'état d'AVANT une modification, et au
 * retour au premier plan) : vies rechargées (version gratuite, hors vies illimitées) et vies illimitées terminées.
 */
export function timeAlerts(s: LivesSnapshot, now: number): Omit<AppAlert, "read">[] {
  const out: Omit<AppAlert, "read">[] = [];
  const recent = (at: number) => at <= now && now - at <= TIME_ALERT_WINDOW_MS;
  if (!s.isPro) {
    const fullAt = heartsFullAt(s.hearts);
    const energyCovers = s.energyUntil !== null && fullAt !== null && s.energyUntil >= fullAt;
    if (fullAt !== null && recent(fullAt) && !energyCovers && normalizeHearts(s.hearts, now).count >= 5) {
      out.push({
        id: `hearts-${fullAt}`,
        kind: "heartsRefilled",
        title: "Vies rechargées",
        body: "Tes 5 vies sont de retour. Puffy est regonflé à bloc !",
        at: fullAt,
        path: "/learn",
      });
    }
    if (s.energyUntil !== null && recent(s.energyUntil)) {
      out.push({
        id: `energy-${s.energyUntil}`,
        kind: "energyEnded",
        title: "Vies illimitées terminées",
        body: "Tes vies illimitées sont finies. Tes vies normales reprennent le relais.",
        at: s.energyUntil,
        path: "/paywall",
      });
    }
  }
  return out;
}

/** Badges obtenus entre deux états (quiz réussis), seulement s'ils sont récents (pas une synchro d'un autre appareil). */
export function badgeAlerts(
  previous: Readonly<Record<string, { passedAt: string }>>,
  next: Readonly<Record<string, { passedAt: string }>>,
  badgeOf: (moduleId: string) => { name: string; moduleTitle: string } | undefined,
  now: number,
): Omit<AppAlert, "read">[] {
  return Object.entries(next)
    .filter(([id, record]) => !(id in previous) && now - Date.parse(record.passedAt) <= DAY_MS)
    .flatMap(([id, record]) => {
      const badge = badgeOf(id);
      if (!badge) return [];
      return [
        {
          id: `badge-${id}`,
          kind: "badge" as const,
          title: `Badge « ${badge.name} » gagné`,
          body: `Quiz du module « ${badge.moduleTitle} » réussi. Bien joué !`,
          at: Date.parse(record.passedAt),
          path: `/module/${id}`,
        },
      ];
    });
}

export interface ReferralSnapshot {
  creditedReferrals: number;
  redeemedCode: string | null;
}

/** Filleuls inscrits (jours Pro gagnés) et code de parrainage accepté. */
export function referralAlerts(previous: ReferralSnapshot, next: ReferralSnapshot, now: number): Omit<AppAlert, "read">[] {
  const out: Omit<AppAlert, "read">[] = [];
  const gained = next.creditedReferrals - previous.creditedReferrals;
  if (gained > 0) {
    out.push({
      id: `referral-${next.creditedReferrals}`,
      kind: "referral",
      title: gained > 1 ? `${gained} filleuls inscrits` : "Un filleul s'est inscrit",
      body: `+${gained} jour${gained > 1 ? "s" : ""} de Skalzy Pro pour toi. Merci de faire grandir la bande !`,
      at: now,
      path: "/referral",
    });
  }
  if (next.redeemedCode !== null && previous.redeemedCode === null) {
    out.push({
      id: `redeem-${next.redeemedCode}`,
      kind: "proDays",
      title: "Jours Pro offerts",
      body: "Ton code de parrainage est validé : profite de Skalzy Pro !",
      at: now,
      path: "/profile",
    });
  }
  return out;
}

/** Paliers de trophées débloqués (un par palier, identifiant stable). */
export function trophyAlerts(fresh: readonly NewTrophy[], now: number): Omit<AppAlert, "read">[] {
  return fresh.flatMap((t) => {
    const def = getTrophy(t.id);
    if (!def) return [];
    return [
      {
        id: `trophy-${t.id}-${t.tierIndex}`,
        kind: "trophy" as const,
        title: `Trophée ${TIER_NAMES[t.tierIndex] ?? ""} : ${def.title}`,
        body: `${def.describe(def.tiers[t.tierIndex] ?? 0)}. +${t.gems} gemmes pour toi !`,
        at: now,
        path: "/trophies",
      },
    ];
  });
}

/** Gel consommé ou série perdue, constatés au retour dans l'app. */
export function streakAlerts(event: StreakEvent | null, now: number): Omit<AppAlert, "read">[] {
  if (!event) return [];
  if (event.kind === "frozen") {
    const n = event.days.length;
    return [
      {
        id: `freeze-${event.days.join(",")}`,
        kind: "streakFrozen",
        title: n > 1 ? `${n} gels de série utilisés` : "Gel de série utilisé",
        body: `Ta série est sauvée. ${event.freezesLeft > 0 ? `Il te reste ${event.freezesLeft} gel${event.freezesLeft > 1 ? "s" : ""}.` : "Pense à en racheter un dans la boutique."}`,
        at: now,
        path: "/learn",
      },
    ];
  }
  return [
    {
      id: `streak-lost-${event.brokeAt}`,
      kind: "streakLost",
      title: `Série de ${event.count} jour${event.count > 1 ? "s" : ""} perdue`,
      body: event.count >= 3 ? "Tu as 48 h pour la réparer depuis l'accueil." : "Une leçon aujourd'hui et c'est reparti !",
      at: now,
      path: "/learn",
    },
  ];
}

/** « à l'instant », « il y a 5 min », « il y a 3 h », « hier », « il y a 4 j ». */
export function formatRelative(at: number, now: number): string {
  const diff = Math.max(0, now - at);
  if (diff < MINUTE_MS) return "à l'instant";
  if (diff < HOUR_MS) return `il y a ${Math.floor(diff / MINUTE_MS)} min`;
  if (diff < DAY_MS) return `il y a ${Math.floor(diff / HOUR_MS)} h`;
  const days = Math.floor(diff / DAY_MS);
  return days === 1 ? "hier" : `il y a ${days} j`;
}
