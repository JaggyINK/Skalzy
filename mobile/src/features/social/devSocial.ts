// Ligue et amis de démonstration (EXPO_PUBLIC_DEV_SOCIAL), pour les captures. Jamais en production.
//   league    : groupe de 30 en ligue Or, toi 9e
//   promoted  : idem + écran de fin de semaine « Promu en Or »
//   relegated : idem + écran « Retour en ligue Argent »
//   outside   : pas encore d'XP cette semaine
// Les amis (fil, demandes reçues et envoyées) sont remplis dans tous les cas.
import type { FeedEntry, FriendRequest } from "../../lib/social/friends";
import { computeZone, type LeagueMember, type LeagueResult, nextLeagueReset, parisWeekStart } from "../../lib/social/league";
import type { OutfitId } from "../../lib/motivation/shop";
import { useSocial } from "../../store/socialStore";
import { THEME_IDS } from "../../theme/themes";

const PSEUDOS = [
  "Inès", "Hugo", "Lina", "Yanis", "Chloé", "Malik", "Zoé", "Théo", "Toi", "Sarah", "Nolan", "Jade", "Adam", "Léa",
  "Rayan", "Manon", "Sacha", "Emma", "Noah", "Camille", "Ilyes", "Louise", "Mathis", "Anaïs", "Kenza", "Lucas",
  "Nina", "Enzo", "Maëlle", "Bilal",
];
const OUTFITS: (OutfitId | null)[] = ["crown", null, "glasses", null, "cap", "scarf", null, null];
const ME = "dev-me";

export function applyDevSocialScenario(scenario: string) {
  const now = Date.now();
  const tier = scenario === "relegated" ? 2 : 3;
  const n = PSEUDOS.length;
  const members: LeagueMember[] = PSEUDOS.map((pseudo, i) => {
    const rank = i + 1;
    const isMe = pseudo === "Toi";
    return {
      rank,
      userId: isMe ? ME : `dev-${i}`,
      pseudo: isMe ? "Toi (Anna)" : pseudo,
      xp: Math.max(0, Math.round(640 - i * 21 - (i % 3) * 4)),
      theme: THEME_IDS[i % THEME_IDS.length],
      outfit: OUTFITS[i % OUTFITS.length],
      isMe,
      zone: computeZone(rank, n, tier),
    };
  });
  const lastResult: LeagueResult | null =
    scenario === "promoted"
      ? { weekStart: "dev-week-promoted", rank: 3, xp: 412, tier: 2, newTier: 3, newTierName: "Or", outcome: "promu" }
      : scenario === "relegated"
        ? { weekStart: "dev-week-relegated", rank: 27, xp: 35, tier: 3, newTier: 2, newTierName: "Argent", outcome: "relegue" }
        : null;
  const outside = scenario === "outside";

  const profile = (i: number, extra: Partial<FeedEntry> = {}) => ({
    userId: `dev-friend-${i}`,
    pseudo: PSEUDOS[i],
    theme: THEME_IDS[(i + 1) % THEME_IDS.length],
    outfit: OUTFITS[(i + 3) % OUTFITS.length],
    streak: [12, 4, 0, 31, 7, 2][i % 6],
    streakLastDay: new Date(now).toISOString().slice(0, 10),
    xp: 1200 + i * 310,
    weeklyXp: [310, 245, 180, 120, 95, 40][i % 6],
    ...extra,
  });
  const feed: FeedEntry[] = [0, 1, 3, 4, 5].map((i, k) => ({ ...profile(i), isMe: false, lastActiveAt: now - k * 3_600_000, lastXpDay: null }));
  feed.splice(2, 0, {
    ...profile(8, { pseudo: "Toi (Anna)", weeklyXp: 196, streak: 9 }),
    userId: ME,
    isMe: true,
    lastActiveAt: now,
    lastXpDay: null,
  });
  const request = (i: number, minutesAgo: number): FriendRequest => ({ ...profile(i), requestedAt: now - minutesAgo * 60_000 });

  useSocial.setState({
    demo: true,
    league: {
      status: outside ? "hors_ligue" : "ok",
      tier,
      tierName: tier === 2 ? "Argent" : "Or",
      weekStart: parisWeekStart(now),
      endsAt: nextLeagueReset(now),
      promotionCount: 7,
      relegationCount: 5,
      myRank: outside ? null : 9,
      lastResult,
      members: outside ? [] : members,
    },
    leagueAt: now,
    seenResultWeek: null,
    feed,
    requests: { incoming: [request(10, 12), request(13, 180)], outgoing: [request(16, 60 * 26)] },
    friendsAt: now,
  });
}
