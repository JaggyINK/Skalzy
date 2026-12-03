// Amis (RPC de la migration 0002) : profils publics, recherche, demandes, fil des amis. Règles pures.
// Profil public = pseudo, thème, tenue, série, XP total et de la semaine. Jamais l'email ni le code de parrainage.
import { isOutfitId, type OutfitId } from "../motivation/shop";
import { isWellFormedCode, normalizeReferralCode } from "../referral";
import { isThemeId, type ThemeId } from "../../theme/themes";

export interface PublicProfile {
  userId: string;
  pseudo: string;
  theme: ThemeId;
  outfit: OutfitId | null;
  streak: number;
  streakLastDay: string | null;
  xp: number;
  weeklyXp: number;
}

export type Friendship = "ami" | "demande_envoyee" | "demande_recue" | null;

export interface SearchResult extends PublicProfile {
  friendship: Friendship;
}

export interface FriendRequest extends PublicProfile {
  requestedAt: number;
}

export interface FriendRequests {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

export interface FeedEntry extends PublicProfile {
  isMe: boolean;
  lastActiveAt: number | null;
  lastXpDay: string | null;
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : 0;
};
const day = (v: unknown) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const ms = (v: unknown) => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? t : null;
};
const records = (v: unknown): Record<string, unknown>[] =>
  Array.isArray(v) ? v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object") : [];

export function parsePublicProfile(raw: unknown): PublicProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.user_id !== "string" || !r.user_id) return null;
  return {
    userId: r.user_id,
    pseudo: (typeof r.pseudo === "string" && r.pseudo.trim()) || "Anonyme",
    theme: isThemeId(r.theme) ? r.theme : "menthe",
    outfit: isOutfitId(r.outfit) ? r.outfit : null,
    streak: Math.max(0, num(r.streak)),
    streakLastDay: day(r.streak_last_day),
    xp: Math.max(0, num(r.xp)),
    weeklyXp: Math.max(0, num(r.weekly_xp)),
  };
}

const FRIENDSHIPS: readonly Exclude<Friendship, null>[] = ["ami", "demande_envoyee", "demande_recue"];

export function parseSearchResults(raw: unknown): SearchResult[] {
  return records(raw).flatMap((r) => {
    const profile = parsePublicProfile(r);
    return profile ? [{ ...profile, friendship: FRIENDSHIPS.find((f) => f === r.friendship) ?? null }] : [];
  });
}

const parseRequestList = (raw: unknown): FriendRequest[] =>
  records(raw).flatMap((r) => {
    const profile = parsePublicProfile(r);
    return profile ? [{ ...profile, requestedAt: ms(r.requested_at) ?? 0 }] : [];
  });

export function parseFriendRequests(raw: unknown): FriendRequests {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return { incoming: parseRequestList(r.incoming), outgoing: parseRequestList(r.outgoing) };
}

export function parseFriendsFeed(raw: unknown): FeedEntry[] {
  return records(raw).flatMap((r) => {
    const profile = parsePublicProfile(r);
    return profile ? [{ ...profile, isMe: r.is_me === true, lastActiveAt: ms(r.last_active_at), lastXpDay: day(r.last_xp_day) }] : [];
  });
}

/** Série encore vivante : dernier jour actif aujourd'hui ou hier (sinon elle est cassée, on affiche 0). */
export function liveStreak(profile: Pick<PublicProfile, "streak" | "streakLastDay">, today: string, yesterday: string): number {
  return profile.streakLastDay === today || profile.streakLastDay === yesterday ? profile.streak : 0;
}

export type SearchQuery = { kind: "code"; value: string } | { kind: "pseudo"; value: string };

/** Recherche : code ami (6 caractères, = code de parrainage) ou début de pseudo (2 à 30 caractères). */
export function parseSearchQuery(input: string): SearchQuery | null {
  const trimmed = input.trim();
  if (trimmed.length < 2 || trimmed.length > 30) return null;
  const code = normalizeReferralCode(trimmed);
  if (trimmed.replace(/[\s-]/g, "").length === 6 && isWellFormedCode(code)) return { kind: "code", value: code };
  return { kind: "pseudo", value: trimmed };
}

// ---------------------------------------------------------------------------
// Réponses des actions
// ---------------------------------------------------------------------------

export type SendRequestStatus =
  | "envoyee"
  | "acceptee"
  | "deja_amis"
  | "deja_demandee"
  | "bloque"
  | "introuvable"
  | "soi_meme"
  | "trop_de_demandes";

const SEND_STATUSES: readonly SendRequestStatus[] = [
  "envoyee",
  "acceptee",
  "deja_amis",
  "deja_demandee",
  "bloque",
  "introuvable",
  "soi_meme",
  "trop_de_demandes",
];

export const SEND_REQUEST_TEXT: Record<SendRequestStatus, string> = {
  envoyee: "Demande envoyée ! Puffy croise les nageoires 🤞",
  acceptee: "Vous êtes amis ! Il ou elle t'avait déjà demandé 🎉",
  deja_amis: "Vous êtes déjà amis.",
  deja_demandee: "Ta demande est déjà partie. Patience !",
  bloque: "Impossible d'ajouter ce profil.",
  introuvable: "Ce profil n'existe plus.",
  soi_meme: "C'est toi 😄 Partage plutôt ton code ami !",
  trop_de_demandes: "Tu as trop de demandes en attente. Annule-en quelques-unes d'abord.",
};

export const parseStatus = <T extends string>(raw: unknown, allowed: readonly T[]): T | null => {
  const status = raw && typeof raw === "object" ? (raw as { status?: unknown }).status : null;
  return allowed.find((s) => s === status) ?? null;
};

export const parseSendStatus = (raw: unknown) => parseStatus(raw, SEND_STATUSES);

/** Après l'envoi d'une demande : nouvel état de la relation affiché dans les résultats de recherche. */
export function friendshipAfterSend(status: SendRequestStatus, previous: Friendship): Friendship {
  switch (status) {
    case "envoyee":
    case "deja_demandee":
      return "demande_envoyee";
    case "acceptee":
    case "deja_amis":
      return "ami";
    default:
      return previous;
  }
}

/** Demandes reçues -> alertes « demande d'ami reçue » (identifiant stable : une seule fois par demande). */
export function friendRequestAlerts(incoming: readonly FriendRequest[], now: number) {
  return incoming.map((r) => ({
    id: `friend-request-${r.userId}-${r.requestedAt}`,
    kind: "friendRequest" as const,
    title: `${r.pseudo} veut être ton ami·e 👋`,
    body: "Accepte sa demande pour comparer vos séries et vos XP de la semaine.",
    at: r.requestedAt || now,
    path: "/friends",
  }));
}
