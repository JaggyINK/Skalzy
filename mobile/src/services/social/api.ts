// Appels Supabase des ligues et des amis (RPC de la migration 0002). Client injecté (faux client dans les tests).
// Jamais d'exception : chaque appel renvoie un résultat affichable.
import type { SupabaseClient } from "@supabase/supabase-js";

import {
  type FeedEntry,
  type FriendRequests,
  parseFriendRequests,
  parseFriendsFeed,
  parseSearchResults,
  parseSendStatus,
  parseStatus,
  type SearchResult,
  type SendRequestStatus,
} from "../../lib/social/friends";
import { type LeagueView, parseLeague } from "../../lib/social/league";
import { parsePlayerCard, type PlayerCard } from "../../lib/social/playerCard";

/**
 * - `offline` : pas de réseau ;
 * - `unavailable` : le serveur n'a pas encore les ligues et les amis (migration 0002 non installée) ;
 * - `signed_out` : il faut un compte ;
 * - `server` : autre refus ou réponse illisible.
 */
export type SocialError = "offline" | "unavailable" | "signed_out" | "server";

export type SocialResult<T> = { ok: true; data: T } | { ok: false; error: SocialError };

export const SOCIAL_ERROR_TEXT: Record<SocialError, string> = {
  offline: "Pas de connexion. Réessaie quand tu as du réseau.",
  unavailable: "Les ligues et les amis arrivent très bientôt.",
  signed_out: "Crée ton compte (gratuit) pour retrouver tes amis et les ligues.",
  server: "Oups, Puffy s'est emmêlé les nageoires. Réessaie dans un instant.",
};

interface ErrorLike {
  code?: string;
  status?: number;
  message?: string;
}

export interface SocialApiDeps {
  client: SupabaseClient | null;
  isNetworkError: (error: unknown) => boolean;
  now?: () => number;
}

export function classifyError(error: unknown, isNetworkError: (error: unknown) => boolean): SocialError {
  if (isNetworkError(error)) return "offline";
  const e = (error ?? {}) as ErrorLike;
  // Fonction absente (PGRST202) ou schéma pas à jour : migration 0002 pas encore installée.
  if (e.code === "PGRST202" || e.code === "42883" || e.status === 404) return "unavailable";
  if (e.code === "28000") return "signed_out";
  return "server";
}

const ACTION_STATUSES = ["ok", "introuvable"] as const;
const RESPOND_STATUSES = ["acceptee", "refusee", "introuvable"] as const;

export function createSocialApi({ client, isNetworkError, now = Date.now }: SocialApiDeps) {
  async function call<T>(fn: string, args: Record<string, unknown> | undefined, parse: (data: unknown) => T | null): Promise<SocialResult<T>> {
    if (!client) return { ok: false, error: "signed_out" };
    try {
      const { data, error } = args ? await client.rpc(fn, args) : await client.rpc(fn);
      if (error) return { ok: false, error: classifyError(error, isNetworkError) };
      const parsed = parse(data);
      return parsed === null ? { ok: false, error: "server" } : { ok: true, data: parsed };
    } catch (error) {
      return { ok: false, error: classifyError(error, isNetworkError) };
    }
  }

  return {
    getMyLeague: (): Promise<SocialResult<LeagueView>> => call("get_my_league", undefined, (d) => parseLeague(d, now())),
    searchProfiles: (query: string): Promise<SocialResult<SearchResult[]>> => call("search_profiles", { query }, parseSearchResults),
    sendFriendRequest: (target: string): Promise<SocialResult<SendRequestStatus>> =>
      call("send_friend_request", { target }, parseSendStatus),
    respondFriendRequest: (requester: string, accept: boolean) =>
      call("respond_friend_request", { requester, accept }, (d) => parseStatus(d, RESPOND_STATUSES)),
    /** Retire un ami, ou annule une demande (envoyée ou reçue). */
    removeFriend: (other: string) => call("remove_friend", { other }, (d) => parseStatus(d, ACTION_STATUSES)),
    blockUser: (other: string) => call("block_user", { other }, (d) => parseStatus(d, ACTION_STATUSES)),
    unblockUser: (other: string) => call("unblock_user", { other }, (d) => parseStatus(d, ACTION_STATUSES)),
    /** Signale un joueur (migration 0008) : 'ok', 'invalid' ou 'plafond' (20 par jour). */
    reportUser: (target: string, reason: ReportReason) =>
      call("report_user", { target, reason }, (d) => (d === "ok" || d === "invalid" || d === "plafond" ? d : null)),
    getFriendRequests: (): Promise<SocialResult<FriendRequests>> => call("get_friend_requests", undefined, parseFriendRequests),
    getFriendsFeed: (): Promise<SocialResult<FeedEntry[]>> => call("get_friends_feed", undefined, parseFriendsFeed),
    getPlayerCard: (target: string): Promise<SocialResult<PlayerCard | "missing">> => call("get_player_card", { p_user: target }, parsePlayerCard),
    setShowcase: (trophyIds: string[]): Promise<SocialResult<string>> =>
      call("set_showcase", { trophy_ids: trophyIds }, (d) => ((d as { status?: unknown } | null)?.status as string | undefined) ?? null),
  };
}

export type SocialApi = ReturnType<typeof createSocialApi>;

export type ReportReason = "pseudo" | "harcelement" | "autre";
