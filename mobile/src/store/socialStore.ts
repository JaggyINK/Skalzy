// Ligues et amis : dernière réponse du serveur gardée sur l'appareil (affichage hors ligne),
// et semaine dont le résultat (promu / relégué) a déjà été montré.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { FeedEntry, FriendRequests } from "../lib/social/friends";
import type { LeagueView } from "../lib/social/league";

interface SocialData {
  league: LeagueView | null;
  leagueAt: number | null;
  feed: FeedEntry[];
  requests: FriendRequests;
  friendsAt: number | null;
  /** Semaine (lundi) dont l'écran de fin de semaine a déjà été montré. */
  seenResultWeek: string | null;
}

interface SocialTransient {
  /** Données de démonstration (captures en dev) : pas d'appel au serveur. */
  demo: boolean;
}

interface SocialActions {
  setLeague: (league: LeagueView, at: number) => void;
  setFriends: (patch: { feed?: FeedEntry[]; requests?: FriendRequests }, at: number) => void;
  markResultSeen: (weekStart: string) => void;
  clear: () => void;
}

const initial = (): SocialData => ({
  league: null,
  leagueAt: null,
  feed: [],
  requests: { incoming: [], outgoing: [] },
  friendsAt: null,
  seenResultWeek: null,
});

export const useSocial = create<SocialData & SocialTransient & SocialActions>()(
  persist(
    (set) => ({
      ...initial(),
      demo: false,
      setLeague: (league, leagueAt) => set({ league, leagueAt }),
      setFriends: (patch, friendsAt) => set({ ...patch, friendsAt }),
      markResultSeen: (seenResultWeek) => set({ seenResultWeek }),
      clear: () => set({ ...initial(), demo: false }),
    }),
    {
      name: "skalzy.social.v1",
      version: 1,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ league, leagueAt, feed, requests, friendsAt, seenResultWeek }) => ({
        league,
        leagueAt,
        feed,
        requests,
        friendsAt,
        seenResultWeek,
      }),
    },
  ),
);
