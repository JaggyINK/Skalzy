// Ligues et amis : branchement réel (client Supabase, stores, centre d'alertes) et cycle de vie.
//
// Au démarrage, à la connexion et au retour au premier plan (au plus toutes les 2 min) : demandes d'ami reçues
// -> alerte « demande d'ami reçue », ligue -> alerte « promu / relégué » en début de semaine.
// Aucune notification push serveur pour l'instant : tout passe par le centre d'alertes local.
import { AppState } from "react-native";

import { friendRequestAlerts } from "../../lib/social/friends";
import { isRecentResult, leagueResultAlert } from "../../lib/social/league";
import { useAccount } from "../../store/accountStore";
import { useAlerts } from "../../store/alertsStore";
import { useSocial } from "../../store/socialStore";
import { supabase } from "../supabase/client";
import { isNetworkError } from "../supabase/errors";
import { createSocialApi, type SocialResult } from "./api";

export { SOCIAL_ERROR_TEXT, type SocialError, type SocialResult } from "./api";

export const socialApi = createSocialApi({ client: supabase, isNetworkError });

const signedIn = () => useAccount.getState().userId !== null;
const notSignedIn = { ok: false, error: "signed_out" } as const;

/** Relit la ligue (et pousse l'alerte de fin de semaine si besoin). */
export async function refreshLeague(): Promise<SocialResult<unknown>> {
  if (useSocial.getState().demo) return { ok: true, data: null };
  if (!signedIn()) return notSignedIn;
  const result = await socialApi.getMyLeague();
  if (result.ok && signedIn()) {
    const now = Date.now();
    useSocial.getState().setLeague(result.data, now);
    if (result.data.lastResult && isRecentResult(result.data.lastResult, now)) useAlerts.getState().push(leagueResultAlert(result.data.lastResult, now));
  }
  return result;
}

/** Relit les amis et les demandes (et pousse les alertes « demande d'ami reçue »). */
export async function refreshFriends(): Promise<SocialResult<unknown>> {
  if (useSocial.getState().demo) return { ok: true, data: null };
  if (!signedIn()) return notSignedIn;
  const [feed, requests] = await Promise.all([socialApi.getFriendsFeed(), socialApi.getFriendRequests()]);
  if (!signedIn()) return notSignedIn;
  const now = Date.now();
  if (feed.ok || requests.ok) {
    useSocial.getState().setFriends({ ...(feed.ok ? { feed: feed.data } : {}), ...(requests.ok ? { requests: requests.data } : {}) }, now);
  }
  if (requests.ok) useAlerts.getState().push(friendRequestAlerts(requests.data.incoming, now));
  return feed.ok ? requests : feed;
}

const REFRESH_EVERY_MS = 2 * 60_000;

export function startSocialSession(): () => void {
  if (!supabase) return () => {};
  let last = 0;
  const refresh = (force = false) => {
    const now = Date.now();
    if (!signedIn() || (!force && now - last < REFRESH_EVERY_MS)) return;
    last = now;
    void refreshFriends();
    void refreshLeague();
  };
  const appState = AppState.addEventListener("change", (state) => state === "active" && refresh());
  const unsubAccount = useAccount.subscribe((state, prev) => {
    if (state.userId && state.userId !== prev.userId) refresh(true);
    if (!state.userId && prev.userId) useSocial.getState().clear();
  });
  refresh(true);
  return () => {
    appState.remove();
    unsubAccount();
  };
}
