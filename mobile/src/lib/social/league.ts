// Ligues hebdomadaires (RPC get_my_league, migration 0002) : lecture de la réponse, zones, compte à rebours.
// Règles pures. Semaine du lundi 00:00 au lundi suivant 00:00, heure de Paris (comme le serveur).
import { isOutfitId, type OutfitId } from "../motivation/shop";
import { isThemeId, type ThemeId } from "../../theme/themes";
import type { IconName } from "../../icons/icons.generated";

export const LEAGUE_TIERS = [
  { tier: 1, name: "Bronze", icon: "league-1-bronze" },
  { tier: 2, name: "Argent", icon: "league-2-silver" },
  { tier: 3, name: "Or", icon: "league-3-gold" },
  { tier: 4, name: "Saphir", icon: "league-4-sapphire" },
  { tier: 5, name: "Rubis", icon: "league-5-ruby" },
  { tier: 6, name: "Émeraude", icon: "league-6-emerald" },
  { tier: 7, name: "Diamant", icon: "league-7-diamond" },
] as const satisfies readonly { tier: number; name: string; icon: IconName }[];

export type LeagueTier = (typeof LEAGUE_TIERS)[number]["tier"];
export const MAX_TIER = 7;
export const DEFAULT_PROMOTION = 7;
export const DEFAULT_RELEGATION = 5;

export const clampTier = (tier: unknown): LeagueTier => {
  const n = Math.round(Number(tier));
  return (Number.isFinite(n) ? Math.min(MAX_TIER, Math.max(1, n)) : 1) as LeagueTier;
};

export const tierInfo = (tier: number) => LEAGUE_TIERS[clampTier(tier) - 1];

export type LeagueZone = "promotion" | "relegation" | "stable";

/** Même règle que le serveur : top 7 promus (sauf Diamant), 5 derniers relégués (sauf Bronze), sans chevauchement. */
export function computeZone(rank: number, size: number, tier: number, promotion = DEFAULT_PROMOTION, relegation = DEFAULT_RELEGATION): LeagueZone {
  if (rank <= promotion && tier < MAX_TIER) return "promotion";
  if (rank > Math.max(size - relegation, promotion) && tier > 1) return "relegation";
  return "stable";
}

export interface LeagueMember {
  rank: number;
  userId: string;
  pseudo: string;
  xp: number;
  theme: ThemeId;
  outfit: OutfitId | null;
  isMe: boolean;
  zone: LeagueZone;
}

export type LeagueOutcome = "promu" | "maintenu" | "relegue";

export interface LeagueResult {
  weekStart: string;
  rank: number;
  xp: number;
  tier: LeagueTier;
  newTier: LeagueTier;
  newTierName: string;
  outcome: LeagueOutcome;
}

export interface LeagueView {
  /** `hors_ligue` : pas encore d'XP cette semaine (on rejoint un groupe au 1er XP). */
  status: "ok" | "hors_ligue";
  tier: LeagueTier;
  tierName: string;
  weekStart: string;
  /** Fin de la semaine (ms), lundi 00:00 heure de Paris. */
  endsAt: number;
  promotionCount: number;
  relegationCount: number;
  myRank: number | null;
  lastResult: LeagueResult | null;
  members: LeagueMember[];
}

const num = (v: unknown, fallback = 0) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : fallback;
};
const str = (v: unknown, fallback = "") => (typeof v === "string" ? v : fallback);
const ZONES: readonly LeagueZone[] = ["promotion", "relegation", "stable"];
const OUTCOMES: readonly LeagueOutcome[] = ["promu", "maintenu", "relegue"];

function parseResult(raw: unknown): LeagueResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const outcome = OUTCOMES.find((o) => o === r.outcome);
  const weekStart = str(r.week_start);
  if (!outcome || !weekStart) return null;
  const newTier = clampTier(r.new_tier ?? r.tier);
  return {
    weekStart,
    rank: num(r.rank),
    xp: num(r.xp),
    tier: clampTier(r.tier),
    newTier,
    newTierName: str(r.new_tier_name, tierInfo(newTier).name),
    outcome,
  };
}

/** Réponse de get_my_league -> vue de l'écran (null si la réponse est inutilisable). */
export function parseLeague(raw: unknown, now: number = Date.now()): LeagueView | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const status = r.status;
  if (status !== "ok" && status !== "hors_ligue") return null;
  const tier = clampTier(r.tier);
  const promotionCount = num(r.promotion_count, tier < MAX_TIER ? DEFAULT_PROMOTION : 0);
  const relegationCount = num(r.relegation_count, tier > 1 ? DEFAULT_RELEGATION : 0);
  const rawMembers = Array.isArray(r.members) ? r.members : [];
  const size = rawMembers.length;
  const members: LeagueMember[] = rawMembers
    .filter((m): m is Record<string, unknown> => !!m && typeof m === "object")
    .map((m, i) => {
      const rank = num(m.rank, i + 1);
      const zone = ZONES.find((z) => z === m.zone) ?? computeZone(rank, size, tier, promotionCount || DEFAULT_PROMOTION, relegationCount || DEFAULT_RELEGATION);
      return {
        rank,
        userId: str(m.user_id),
        pseudo: str(m.pseudo).trim() || "Anonyme",
        xp: Math.max(0, num(m.xp)),
        theme: isThemeId(m.theme) ? m.theme : "menthe",
        outfit: isOutfitId(m.outfit) ? m.outfit : null,
        isMe: m.is_me === true,
        zone,
      };
    })
    .sort((a, b) => a.rank - b.rank);
  const endsAt = Date.parse(str(r.ends_at));
  const myRank = r.my_rank == null ? (members.find((m) => m.isMe)?.rank ?? null) : num(r.my_rank);
  return {
    status,
    tier,
    tierName: str(r.tier_name, tierInfo(tier).name),
    weekStart: str(r.week_start, parisWeekStart(now)),
    endsAt: Number.isFinite(endsAt) ? endsAt : nextLeagueReset(now),
    promotionCount,
    relegationCount,
    myRank,
    lastResult: parseResult(r.last_result),
    members,
  };
}

/** Index de la 1re ligne de chaque zone, pour dessiner les séparateurs « Zone de promotion / relégation ». */
export function zoneBoundaries(members: readonly LeagueMember[]): { promotionEnd: number; relegationStart: number } {
  const lastPromo = members.reduce((i, m, k) => (m.zone === "promotion" ? k : i), -1);
  const firstReleg = members.findIndex((m) => m.zone === "relegation");
  return { promotionEnd: lastPromo + 1, relegationStart: firstReleg === -1 ? members.length : firstReleg };
}

// ---------------------------------------------------------------------------
// Heure de Paris (règle européenne : heure d'été du dernier dimanche de mars, 01:00 UTC,
// au dernier dimanche d'octobre, 01:00 UTC). Calcul fermé, sans dépendre du fuseau de l'iPhone.
// ---------------------------------------------------------------------------

const MINUTE_MS = 60_000;
const DAY_MS = 86_400_000;

/** Dernier dimanche du mois (0-11), à 01:00 UTC. */
function lastSundayAt1Utc(year: number, month: number): number {
  const lastDay = new Date(Date.UTC(year, month + 1, 0));
  return Date.UTC(year, month, lastDay.getUTCDate() - lastDay.getUTCDay(), 1);
}

/** Décalage de Paris par rapport à UTC, en minutes (60 l'hiver, 120 l'été). */
export function parisOffsetMinutes(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  return utcMs >= lastSundayAt1Utc(year, 2) && utcMs < lastSundayAt1Utc(year, 9) ? 120 : 60;
}

/** Heure murale de Paris codée comme un instant UTC (pour lire jour, heure, jour de la semaine). */
const parisWall = (utcMs: number) => new Date(utcMs + parisOffsetMinutes(utcMs) * MINUTE_MS);

const isoDay = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

/** Lundi (heure de Paris) de la semaine en cours, « AAAA-MM-JJ ». */
export function parisWeekStart(now: number): string {
  const wall = parisWall(now);
  const sinceMonday = (wall.getUTCDay() + 6) % 7;
  return isoDay(new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() - sinceMonday)));
}

/** Prochain lundi 00:00 heure de Paris (fin de la semaine de ligue), en ms. */
export function nextLeagueReset(now: number): number {
  const wall = parisWall(now);
  const untilMonday = (8 - wall.getUTCDay()) % 7 || 7;
  const midnightWall = Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + untilMonday);
  // Les changements d'heure ont lieu le dimanche à 01:00 UTC : le lundi à minuit, le décalage est déjà le bon.
  const winter = midnightWall - 60 * MINUTE_MS;
  return parisOffsetMinutes(winter) === 60 ? winter : midnightWall - 120 * MINUTE_MS;
}

/** Fin de semaine à afficher : celle du serveur si elle est à venir, sinon le calcul local. */
export const leagueEndsAt = (view: Pick<LeagueView, "endsAt"> | null, now: number): number =>
  view && view.endsAt > now ? view.endsAt : nextLeagueReset(now);

/** « 2 j 5 h », « 5 h 12 min », « 12 min », « moins d'une minute ». */
export function formatCountdown(ms: number): string {
  if (ms < MINUTE_MS) return "moins d'une minute";
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / MINUTE_MS);
  if (days > 0) return hours > 0 ? `${days} j ${hours} h` : `${days} j`;
  if (hours > 0) return minutes > 0 ? `${hours} h ${minutes} min` : `${hours} h`;
  return `${minutes} min`;
}

/** Version VoiceOver : « 2 jours et 5 heures ». */
export function spokenCountdown(ms: number): string {
  const days = Math.floor(ms / DAY_MS);
  const hours = Math.floor((ms % DAY_MS) / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / MINUTE_MS);
  const part = (n: number, unit: string) => `${n} ${unit}${n > 1 ? "s" : ""}`;
  if (days > 0) return hours > 0 ? `${part(days, "jour")} et ${part(hours, "heure")}` : part(days, "jour");
  if (hours > 0) return minutes > 0 ? `${part(hours, "heure")} et ${part(minutes, "minute")}` : part(hours, "heure");
  return minutes > 0 ? part(minutes, "minute") : "moins d'une minute";
}

/** Message de fin de semaine (écran animé et centre d'alertes). */
export function resultMessage(result: LeagueResult): { title: string; body: string } {
  switch (result.outcome) {
    case "promu":
      return {
        title: `Promu en ligue ${result.newTierName} !`,
        body: `${rankLabel(result.rank)} avec ${result.xp} XP la semaine dernière. Puffy est fier de toi !`,
      };
    case "relegue":
      return {
        title: `Retour en ligue ${result.newTierName}`,
        body: `${rankLabel(result.rank)} avec ${result.xp} XP. Une petite leçon par jour et tu remontes vite.`,
      };
    case "maintenu":
      return {
        title: `Tu restes en ligue ${result.newTierName}`,
        body: `${rankLabel(result.rank)} avec ${result.xp} XP. Vise le top 7 cette semaine !`,
      };
  }
}

export const rankLabel = (rank: number) => (rank === 1 ? "1re place" : `${rank}e place`);

/** Fin de semaine -> alerte du centre d'alertes (promu ou relégué seulement ; identifiant = semaine). */
export function leagueResultAlert(result: LeagueResult, at: number) {
  if (result.outcome === "maintenu") return [];
  const { title, body } = resultMessage(result);
  return [
    {
      id: `league-${result.weekStart}`,
      kind: result.outcome === "promu" ? ("leaguePromoted" as const) : ("leagueRelegated" as const),
      title,
      body,
      at,
      path: "/league",
    },
  ];
}

/** Résultat de la semaine qui vient de se terminer (pas un vieux résultat d'il y a plusieurs semaines). */
export function isRecentResult(result: LeagueResult, now: number): boolean {
  return result.weekStart >= parisWeekStart(now - 7 * DAY_MS);
}

/** XP qu'il te manque pour entrer dans la zone de promotion (0 si tu y es, null sans promotion possible). */
export function promotionGap(members: readonly LeagueMember[], promotionCount: number): number | null {
  const me = members.find((m) => m.isMe);
  if (!me || promotionCount <= 0) return null;
  if (me.zone === "promotion") return 0;
  const last = members.find((m) => m.rank === promotionCount);
  return last ? Math.max(1, last.xp - me.xp + 1) : null;
}
