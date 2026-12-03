// Ligues et amis (migration 0002) : lecture de get_my_league -> zones, compte à rebours heure de Paris
// (changements d'heure compris), cycle de vie d'une demande d'ami avec un serveur simulé.
import { addAlerts } from "../lib/alerts";
import { friendRequestAlerts, liveStreak, parseFriendsFeed, parseSearchQuery } from "../lib/social/friends";
import {
  computeZone,
  formatCountdown,
  isRecentResult,
  leagueEndsAt,
  leagueResultAlert,
  nextLeagueReset,
  parisOffsetMinutes,
  parisWeekStart,
  parseLeague,
  promotionGap,
  spokenCountdown,
  zoneBoundaries,
} from "../lib/social/league";
import { classifyError, createSocialApi } from "../services/social/api";
import { isNetworkError } from "../services/supabase/errors";
import { createFakeSupabase } from "../test-utils/fakeSupabase";

const H = 3_600_000;
const utc = (iso: string) => Date.parse(iso);

function member(rank: number, extra: Record<string, unknown> = {}) {
  return { rank, user_id: `u${rank}`, pseudo: `Joueur ${rank}`, xp: 500 - rank * 10, theme: "indigo", outfit: null, is_me: false, ...extra };
}

describe("ligues : get_my_league -> classement et zones", () => {
  it("zones du serveur reprises telles quelles, ma ligne repérée", () => {
    const raw = {
      status: "ok",
      tier: 3,
      tier_name: "Or",
      week_start: "2026-11-30",
      ends_at: "2026-12-06T23:00:00+00:00",
      promotion_count: 7,
      relegation_count: 5,
      my_rank: 9,
      last_result: null,
      members: Array.from({ length: 30 }, (_, i) =>
        member(i + 1, { zone: i < 7 ? "promotion" : i >= 25 ? "relegation" : "stable", is_me: i === 8, theme: i % 2 ? "corail" : "pas-un-theme", outfit: i === 0 ? "crown" : "chapeau" }),
      ),
    };
    const view = parseLeague(raw)!;
    expect(view.tierName).toBe("Or");
    expect(view.endsAt).toBe(utc("2026-12-06T23:00:00Z"));
    expect(view.myRank).toBe(9);
    expect(view.members.filter((m) => m.zone === "promotion")).toHaveLength(7);
    expect(view.members.filter((m) => m.zone === "relegation").map((m) => m.rank)).toEqual([26, 27, 28, 29, 30]);
    expect(view.members[8]).toMatchObject({ isMe: true, rank: 9 });
    expect(view.members[0]).toMatchObject({ theme: "menthe", outfit: "crown" }); // valeurs inconnues ramenées
    expect(view.members[2].outfit).toBeNull();
    expect(zoneBoundaries(view.members)).toEqual({ promotionEnd: 7, relegationStart: 25 });
    expect(promotionGap(view.members, 7)).toBe(view.members[6].xp - view.members[8].xp + 1);
  });

  it("zone absente : même règle que le serveur (Bronze sans relégation, Diamant sans promotion, petits groupes)", () => {
    expect([1, 7, 8, 25, 26, 30].map((r) => computeZone(r, 30, 3))).toEqual(["promotion", "promotion", "stable", "stable", "relegation", "relegation"]);
    expect(computeZone(30, 30, 1)).toBe("stable");
    expect(computeZone(1, 30, 7)).toBe("stable");
    expect(computeZone(30, 30, 7)).toBe("relegation");
    // 9 joueurs : les 7 premiers montent, la relégation ne mord pas sur la promotion.
    expect(Array.from({ length: 9 }, (_, i) => computeZone(i + 1, 9, 2))).toEqual([
      ...Array(7).fill("promotion"),
      "relegation",
      "relegation",
    ]);
    const view = parseLeague({ status: "ok", tier: 7, members: Array.from({ length: 12 }, (_, i) => member(i + 1)) })!;
    expect(view.promotionCount).toBe(0);
    expect(view.members.filter((m) => m.zone === "relegation").map((m) => m.rank)).toEqual([8, 9, 10, 11, 12]);
  });

  it("hors ligue, résultat de la semaine passée, réponses invalides", () => {
    const now = utc("2026-12-01T09:00:00Z");
    const view = parseLeague(
      {
        status: "hors_ligue",
        tier: 2,
        members: [],
        last_result: { week_start: "2026-11-23", rank: 3, xp: 412, tier: 1, new_tier: 2, new_tier_name: "Argent", outcome: "promu" },
      },
      now,
    )!;
    expect(view.status).toBe("hors_ligue");
    expect(view.endsAt).toBe(nextLeagueReset(now)); // pas de ends_at : calcul local
    expect(view.lastResult).toMatchObject({ outcome: "promu", newTier: 2 });
    expect(isRecentResult(view.lastResult!, now)).toBe(true);
    expect(isRecentResult({ ...view.lastResult!, weekStart: "2026-11-09" }, now)).toBe(false);
    expect(leagueResultAlert(view.lastResult!, now)[0]).toMatchObject({ id: "league-2026-11-23", kind: "leaguePromoted", path: "/league" });
    expect(leagueResultAlert({ ...view.lastResult!, outcome: "relegue" }, now)[0].kind).toBe("leagueRelegated");
    expect(leagueResultAlert({ ...view.lastResult!, outcome: "maintenu" }, now)).toEqual([]);
    expect(parseLeague(null)).toBeNull();
    expect(parseLeague({ status: "erreur" })).toBeNull();
  });
});

describe("ligues : compte à rebours jusqu'à lundi 00:00, heure de Paris", () => {
  it("heure d'hiver : lundi minuit = dimanche 23:00 UTC", () => {
    const now = utc("2026-12-03T12:00:00Z"); // jeudi
    expect(nextLeagueReset(now)).toBe(utc("2026-12-06T23:00:00Z"));
    expect(parisWeekStart(now)).toBe("2026-11-30");
    expect(formatCountdown(nextLeagueReset(now) - now)).toBe("3 j 11 h");
  });

  it("heure d'été : lundi minuit = dimanche 22:00 UTC", () => {
    expect(nextLeagueReset(utc("2026-07-15T08:00:00Z"))).toBe(utc("2026-07-19T22:00:00Z"));
  });

  it("passage à l'heure d'été (dimanche 29 mars 2026) : la semaine dure une heure de moins", () => {
    const now = utc("2026-03-28T12:00:00Z"); // samedi 13:00 à Paris
    expect(parisOffsetMinutes(utc("2026-03-29T00:59:59Z"))).toBe(60);
    expect(parisOffsetMinutes(utc("2026-03-29T01:00:00Z"))).toBe(120);
    expect(nextLeagueReset(now)).toBe(utc("2026-03-29T22:00:00Z"));
    expect(nextLeagueReset(now) - now).toBe(34 * H);
    expect(nextLeagueReset(utc("2026-03-23T00:00:00Z")) - utc("2026-03-22T23:00:00Z")).toBe(7 * 24 * H - H);
  });

  it("retour à l'heure d'hiver (dimanche 25 octobre 2026) : une heure de plus", () => {
    const now = utc("2026-10-24T12:00:00Z"); // samedi 14:00 à Paris
    expect(parisOffsetMinutes(utc("2026-10-25T00:59:59Z"))).toBe(120);
    expect(parisOffsetMinutes(utc("2026-10-25T01:00:00Z"))).toBe(60);
    expect(nextLeagueReset(now)).toBe(utc("2026-10-25T23:00:00Z"));
    expect(nextLeagueReset(now) - now).toBe(35 * H);
  });

  it("pile lundi 00:00 à Paris : la semaine suivante ; dimanche 23:30 : 30 min", () => {
    const monday = utc("2026-12-06T23:00:00Z");
    expect(parisWeekStart(monday)).toBe("2026-12-07");
    expect(nextLeagueReset(monday)).toBe(utc("2026-12-13T23:00:00Z"));
    expect(parisWeekStart(monday - 1)).toBe("2026-11-30");
    expect(nextLeagueReset(utc("2026-12-06T22:30:00Z")) - utc("2026-12-06T22:30:00Z")).toBe(30 * 60_000);
    // Fuseau de l'iPhone ignoré : 23:30 UTC un dimanche = lundi 00:30 à Paris.
    expect(parisWeekStart(utc("2026-12-06T23:30:00Z"))).toBe("2026-12-07");
  });

  it("fin du serveur prioritaire tant qu'elle est à venir ; formats", () => {
    const now = utc("2026-12-03T12:00:00Z");
    expect(leagueEndsAt({ endsAt: utc("2026-12-06T23:00:00Z") }, now)).toBe(utc("2026-12-06T23:00:00Z"));
    expect(leagueEndsAt({ endsAt: utc("2026-11-29T23:00:00Z") }, now)).toBe(nextLeagueReset(now));
    expect(formatCountdown(5 * H + 12 * 60_000)).toBe("5 h 12 min");
    expect(formatCountdown(12 * 60_000)).toBe("12 min");
    expect(formatCountdown(10_000)).toBe("moins d'une minute");
    expect(spokenCountdown(2 * 24 * H + 5 * H)).toBe("2 jours et 5 heures");
  });
});

// ---------------------------------------------------------------------------
// Amis : serveur simulé partagé par deux comptes (mêmes règles que la migration 0002)
// ---------------------------------------------------------------------------

const A = "aaaaaaaa-0000-0000-0000-000000000001";
const B = "bbbbbbbb-0000-0000-0000-000000000002";
const PSEUDO: Record<string, string> = { [A]: "Anna", [B]: "Bilal" };
const ok = (data: unknown) => ({ data, error: null });

function socialServer() {
  type F = { low: string; high: string; requester: string; status: "pending" | "accepted"; at: string };
  const friendships: F[] = [];
  const blocks: { by: string; who: string }[] = [];
  const pair = (x: string, y: string) => friendships.find((f) => f.low === (x < y ? x : y) && f.high === (x < y ? y : x));
  const blocked = (x: string, y: string) => blocks.some((b) => (b.by === x && b.who === y) || (b.by === y && b.who === x));
  const profile = (id: string) => ({ user_id: id, pseudo: PSEUDO[id], theme: "corail", outfit: null, streak: 3, streak_last_day: "2026-12-03", xp: 900, weekly_xp: 120 });
  const other = (f: F, me: string) => (f.low === me ? f.high : f.low);
  let clock = 0;

  const clientFor = (me: string) => {
    const fake = createFakeSupabase(me);
    fake.rpcHandlers.send_friend_request = ({ target }) => {
      const t = String(target);
      if (!PSEUDO[t]) return ok({ status: "introuvable" });
      if (t === me) return ok({ status: "soi_meme" });
      if (blocked(me, t)) return ok({ status: "bloque" });
      const f = pair(me, t);
      if (f?.status === "accepted") return ok({ status: "deja_amis" });
      if (f?.requester === me) return ok({ status: "deja_demandee" });
      if (f) {
        f.status = "accepted";
        return ok({ status: "acceptee" });
      }
      friendships.push({ low: me < t ? me : t, high: me < t ? t : me, requester: me, status: "pending", at: new Date(Date.UTC(2026, 11, 3, 10, clock++)).toISOString() });
      return ok({ status: "envoyee" });
    };
    fake.rpcHandlers.respond_friend_request = ({ requester, accept }) => {
      const f = pair(me, String(requester));
      if (!f || f.status !== "pending" || f.requester === me) return ok({ status: "introuvable" });
      if (accept) {
        f.status = "accepted";
        return ok({ status: "acceptee" });
      }
      friendships.splice(friendships.indexOf(f), 1);
      return ok({ status: "refusee" });
    };
    fake.rpcHandlers.remove_friend = ({ other: o }) => {
      const f = pair(me, String(o));
      if (!f) return ok({ status: "introuvable" });
      friendships.splice(friendships.indexOf(f), 1);
      return ok({ status: "ok" });
    };
    fake.rpcHandlers.block_user = ({ other: o }) => {
      const f = pair(me, String(o));
      if (f) friendships.splice(friendships.indexOf(f), 1);
      blocks.push({ by: me, who: String(o) });
      return ok({ status: "ok" });
    };
    fake.rpcHandlers.get_friend_requests = () =>
      ok({
        incoming: friendships.filter((f) => f.status === "pending" && f.requester !== me && (f.low === me || f.high === me)).map((f) => ({ ...profile(f.requester), requested_at: f.at })),
        outgoing: friendships.filter((f) => f.status === "pending" && f.requester === me).map((f) => ({ ...profile(other(f, me)), requested_at: f.at })),
      });
    fake.rpcHandlers.get_friends_feed = () =>
      ok([
        { ...profile(me), is_me: true, last_active_at: null, last_xp_day: null },
        ...friendships.filter((f) => f.status === "accepted" && (f.low === me || f.high === me)).map((f) => ({ ...profile(other(f, me)), is_me: false, last_active_at: "2026-12-03T09:00:00Z", last_xp_day: "2026-12-03" })),
      ]);
    fake.rpcHandlers.search_profiles = ({ query }) =>
      ok(
        Object.keys(PSEUDO)
          .filter((id) => id !== me && !blocked(me, id) && PSEUDO[id].toLowerCase().startsWith(String(query).toLowerCase()))
          .map((id) => {
            const f = pair(me, id);
            return { ...profile(id), friendship: !f ? null : f.status === "accepted" ? "ami" : f.requester === me ? "demande_envoyee" : "demande_recue" };
          }),
      );
    return { fake, api: createSocialApi({ client: fake.client, isNetworkError }) };
  };
  return { clientFor };
}

describe("amis : cycle de vie d'une demande", () => {
  it("envoyer -> reçue chez l'autre -> accepter -> fil -> retirer", async () => {
    const server = socialServer();
    const anna = server.clientFor(A).api;
    const bilal = server.clientFor(B).api;

    expect(await anna.searchProfiles("bi")).toEqual({ ok: true, data: [expect.objectContaining({ userId: B, pseudo: "Bilal", friendship: null })] });
    expect(await anna.sendFriendRequest(B)).toEqual({ ok: true, data: "envoyee" });
    expect(await anna.sendFriendRequest(B)).toEqual({ ok: true, data: "deja_demandee" });
    expect((await anna.searchProfiles("Bil")).ok && (await anna.searchProfiles("Bil"))).toMatchObject({ data: [{ friendship: "demande_envoyee" }] });

    const forBilal = await bilal.getFriendRequests();
    expect(forBilal.ok && forBilal.data.incoming.map((r) => r.pseudo)).toEqual(["Anna"]);
    const forAnna = await anna.getFriendRequests();
    expect(forAnna.ok && forAnna.data.outgoing.map((r) => r.userId)).toEqual([B]);

    expect(await bilal.respondFriendRequest(A, true)).toEqual({ ok: true, data: "acceptee" });
    const feed = await anna.getFriendsFeed();
    expect(feed.ok && feed.data.map((f) => [f.pseudo, f.isMe])).toEqual([
      ["Anna", true],
      ["Bilal", false],
    ]);
    expect(feed.ok && feed.data[1]).toMatchObject({ streak: 3, weeklyXp: 120, lastXpDay: "2026-12-03" });

    expect(await anna.removeFriend(B)).toEqual({ ok: true, data: "ok" });
    const after = await anna.getFriendsFeed();
    expect(after.ok && after.data).toHaveLength(1);
  });

  it("refuser, annuler une demande envoyée, demande croisée acceptée d'office", async () => {
    const server = socialServer();
    const anna = server.clientFor(A).api;
    const bilal = server.clientFor(B).api;

    await anna.sendFriendRequest(B);
    expect(await bilal.respondFriendRequest(A, false)).toEqual({ ok: true, data: "refusee" });
    const none = await bilal.getFriendRequests();
    expect(none.ok && none.data.incoming).toEqual([]);

    await anna.sendFriendRequest(B);
    expect(await anna.removeFriend(B)).toEqual({ ok: true, data: "ok" }); // annuler
    const cancelled = await bilal.getFriendRequests();
    expect(cancelled.ok && cancelled.data.incoming).toEqual([]);
    expect(await anna.respondFriendRequest(B, true)).toEqual({ ok: true, data: "introuvable" });

    await bilal.sendFriendRequest(A);
    expect(await anna.sendFriendRequest(B)).toEqual({ ok: true, data: "acceptee" });
    expect(await anna.sendFriendRequest(B)).toEqual({ ok: true, data: "deja_amis" });
    expect(await anna.sendFriendRequest(A)).toEqual({ ok: true, data: "soi_meme" });
  });

  it("bloquer : amitié retirée, invisible en recherche, plus de demande possible", async () => {
    const server = socialServer();
    const anna = server.clientFor(A).api;
    const bilal = server.clientFor(B).api;
    await anna.sendFriendRequest(B);
    await bilal.respondFriendRequest(A, true);
    expect(await bilal.blockUser(A)).toEqual({ ok: true, data: "ok" });
    const feed = await anna.getFriendsFeed();
    expect(feed.ok && feed.data.map((f) => f.userId)).toEqual([A]);
    expect(await anna.searchProfiles("bil")).toEqual({ ok: true, data: [] });
    expect(await anna.sendFriendRequest(B)).toEqual({ ok: true, data: "bloque" });
  });

  it("alerte « demande d'ami reçue » : une seule fois par demande", () => {
    const requests = [{ userId: B, pseudo: "Bilal", theme: "corail" as const, outfit: null, streak: 0, streakLastDay: null, xp: 0, weeklyXp: 0, requestedAt: 1_000 }];
    const first = addAlerts({ alerts: [], knownIds: [] }, friendRequestAlerts(requests, 5_000));
    expect(first.alerts[0]).toMatchObject({ kind: "friendRequest", path: "/friends", title: "Bilal veut être ton ami·e 👋" });
    expect(addAlerts(first, friendRequestAlerts(requests, 9_000))).toBe(first);
  });

  it("hors ligne, migration absente, recherche et série", async () => {
    const { fake, api } = socialServer().clientFor(A);
    fake.setOffline(true);
    expect(await api.getFriendsFeed()).toEqual({ ok: false, error: "offline" });
    fake.setOffline(false);
    delete fake.rpcHandlers.get_my_league;
    expect(await api.getMyLeague()).toEqual({ ok: false, error: "unavailable" });
    expect(classifyError({ code: "28000" }, isNetworkError)).toBe("signed_out");
    expect(await createSocialApi({ client: null, isNetworkError }).getFriendsFeed()).toEqual({ ok: false, error: "signed_out" });

    expect(parseSearchQuery("k7pq2m")).toEqual({ kind: "code", value: "K7PQ2M" });
    expect(parseSearchQuery("K7-PQ2M")).toEqual({ kind: "code", value: "K7PQ2M" });
    expect(parseSearchQuery("Léa")).toEqual({ kind: "pseudo", value: "Léa" });
    expect(parseSearchQuery("a")).toBeNull();
    const [entry] = parseFriendsFeed([{ user_id: B, pseudo: "", streak: 5, streak_last_day: "2026-12-01", xp: "12", weekly_xp: null }]);
    expect(entry).toMatchObject({ pseudo: "Anonyme", xp: 12, weeklyXp: 0 });
    expect(liveStreak(entry, "2026-12-03", "2026-12-02")).toBe(0);
    expect(liveStreak({ ...entry, streakLastDay: "2026-12-02" }, "2026-12-03", "2026-12-02")).toBe(5);
  });
});
