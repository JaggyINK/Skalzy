import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

import {
  friendshipAfterSend,
  type FriendRequest,
  parseSearchQuery,
  type PublicProfile,
  type SearchResult,
  SEND_REQUEST_TEXT,
} from "../../lib/social/friends";
import { refreshFriends, SOCIAL_ERROR_TEXT, type SocialError, socialApi } from "../../services/social";
import { isSupabaseConfigured } from "../../services/supabase/config";
import { useAccount } from "../../store/accountStore";
import { useSocial } from "../../store/socialStore";

type Message = { text: string; tone: "success" | "error" };

const announce = (text: string) => AccessibilityInfo.announceForAccessibility(text);

const dropRequest = (side: "incoming" | "outgoing", userId: string) =>
  useSocial.setState((s) => ({ requests: { ...s.requests, [side]: s.requests[side].filter((r) => r.userId !== userId) } }));

/** Amis : fil (série, XP de la semaine), demandes reçues / envoyées, et actions (avec mise à jour immédiate). */
export function useFriends() {
  const signedIn = useAccount((s) => s.userId !== null);
  const demo = useSocial((s) => s.demo);
  const feed = useSocial((s) => s.feed);
  const requests = useSocial((s) => s.requests);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<SocialError | null>(null);
  const [message, setMessage] = useState<Message | null>(null);

  const say = useCallback((next: Message) => {
    setMessage(next);
    announce(next.text);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const result = await refreshFriends();
    setLoading(false);
    setError(result.ok ? null : result.error);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (signedIn && !demo) void refresh();
    }, [signedIn, demo, refresh]),
  );

  /** Mise à jour immédiate de l'écran, appel au serveur, puis relecture (ou retour arrière en cas d'échec). */
  const act = useCallback(
    async (optimistic: () => void, call: () => Promise<{ ok: boolean; error?: SocialError }>, success: string) => {
      optimistic();
      if (demo) {
        say({ text: success, tone: "success" });
        return true;
      }
      const result = await call();
      if (!result.ok) {
        say({ text: SOCIAL_ERROR_TEXT[result.error ?? "server"], tone: "error" });
        void refresh();
        return false;
      }
      say({ text: success, tone: "success" });
      void refresh();
      return true;
    },
    [demo, refresh, say],
  );

  const accept = useCallback(
    (r: FriendRequest) =>
      act(
        () => {
          dropRequest("incoming", r.userId);
          useSocial.setState((s) => ({ feed: [...s.feed, { ...r, isMe: false, lastActiveAt: null, lastXpDay: null }] }));
        },
        () => socialApi.respondFriendRequest(r.userId, true),
        `${r.pseudo} fait maintenant partie de tes amis 🎉`,
      ),
    [act],
  );

  const refuse = useCallback(
    (r: FriendRequest) => act(() => dropRequest("incoming", r.userId), () => socialApi.respondFriendRequest(r.userId, false), "Demande refusée."),
    [act],
  );

  const cancel = useCallback(
    (r: FriendRequest) => act(() => dropRequest("outgoing", r.userId), () => socialApi.removeFriend(r.userId), "Demande annulée."),
    [act],
  );

  const remove = useCallback(
    (p: PublicProfile) =>
      act(
        () => useSocial.setState((s) => ({ feed: s.feed.filter((f) => f.userId !== p.userId) })),
        () => socialApi.removeFriend(p.userId),
        `${p.pseudo} ne fait plus partie de tes amis.`,
      ),
    [act],
  );

  const block = useCallback(
    (p: PublicProfile) =>
      act(
        () =>
          useSocial.setState((s) => ({
            feed: s.feed.filter((f) => f.userId !== p.userId),
            requests: {
              incoming: s.requests.incoming.filter((r) => r.userId !== p.userId),
              outgoing: s.requests.outgoing.filter((r) => r.userId !== p.userId),
            },
          })),
        () => socialApi.blockUser(p.userId),
        `${p.pseudo} est bloqué·e. Vous ne vous verrez plus dans Skalzy.`,
      ),
    [act],
  );

  /** Envoie une demande ; renvoie le nouvel état de la relation (pour la liste de recherche). */
  const send = useCallback(
    async (p: SearchResult): Promise<SearchResult["friendship"]> => {
      if (demo) {
        say({ text: SEND_REQUEST_TEXT.envoyee, tone: "success" });
        return "demande_envoyee";
      }
      const result = await socialApi.sendFriendRequest(p.userId);
      if (!result.ok) {
        say({ text: SOCIAL_ERROR_TEXT[result.error], tone: "error" });
        return p.friendship;
      }
      const ok = result.data === "envoyee" || result.data === "acceptee" || result.data === "deja_demandee" || result.data === "deja_amis";
      say({ text: SEND_REQUEST_TEXT[result.data], tone: ok ? "success" : "error" });
      void refresh();
      return friendshipAfterSend(result.data, p.friendship);
    },
    [demo, refresh, say],
  );

  const mode: "guest" | "unconfigured" | "account" = demo || signedIn ? "account" : isSupabaseConfigured ? "guest" : "unconfigured";
  return { mode, feed, requests, loading, error, message, clearMessage: () => setMessage(null), refresh, accept, refuse, cancel, remove, block, send };
}

const DEMO_RESULTS = (query: string): SearchResult[] => {
  const feed = useSocial.getState().feed.filter((f) => !f.isMe);
  return feed
    .filter((f) => f.pseudo.toLowerCase().startsWith(query.toLowerCase().slice(0, 1)))
    .slice(0, 3)
    .map((f, i) => ({ ...f, friendship: i === 0 ? "ami" : null }));
};

/** Recherche par pseudo ou code ami, avec un petit délai pendant la frappe. */
export function useFriendSearch(input: string) {
  const demo = useSocial((s) => s.demo);
  const [state, setState] = useState<{ value: string | null; results: SearchResult[]; error: SocialError | null }>({
    value: null,
    results: [],
    error: null,
  });
  const query = parseSearchQuery(input);
  const value = query?.value ?? null;

  useEffect(() => {
    if (!value) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const result = demo ? { ok: true as const, data: DEMO_RESULTS(value) } : await socialApi.searchProfiles(value);
      if (cancelled) return;
      setState(result.ok ? { value, results: result.data, error: null } : { value, results: [], error: result.error });
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [value, demo]);

  const update = useCallback((userId: string, patch: Partial<SearchResult> | null) => {
    setState((s) => ({
      ...s,
      results: patch ? s.results.map((r) => (r.userId === userId ? { ...r, ...patch } : r)) : s.results.filter((r) => r.userId !== userId),
    }));
  }, []);

  // Résultats de la saisie actuelle seulement (pendant la frappe : chargement).
  const fresh = value !== null && state.value === value;
  return { query, results: fresh ? state.results : [], loading: value !== null && !fresh, error: fresh ? state.error : null, update };
}
