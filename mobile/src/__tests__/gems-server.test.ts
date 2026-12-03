// Gemmes côté serveur (migration 0002) avec un client Supabase simulé : ordre synchro -> claim_gems,
// correction du solde optimiste, boutique spend_gems (refus, coupure), fusion des gels / tenues / quêtes.
import {
  chestClaim,
  chestOutcome,
  type GemClaim,
  lessonClaims,
  newAttemptId,
  parseClaimResponse,
  questClaims,
  quizClaims,
  reconcileGems,
  trophyClaims,
} from "../lib/motivation/claims";
import { emptyQuestState } from "../lib/motivation/quests";
import type { OutfitId } from "../lib/motivation/shop";
import { createGemShop, type ShopOutcome, type ShopPurchase, type WalletPort } from "../services/gems/shop";
import { isNetworkError } from "../services/supabase/errors";
import { createSyncEngine, type SyncDeps } from "../services/sync/engine";
import type { SyncedProgress } from "../services/sync/mapping";
import type { LocalState, SyncBase } from "../services/sync/merge";
import { type LocalMotivation, type MotivationBase, mergeMotivation } from "../services/sync/motivation";
import { enqueue, pendingClaimGems, type QueueOp } from "../services/sync/queue";
import { createFakeSupabase, type FakeSupabase } from "../test-utils/fakeSupabase";

const USER = "22222222-2222-2222-2222-222222222222";
const NOW = Date.parse("2026-12-03T12:00:00.000Z");
const TODAY = "2026-12-03";
const LESSON = "01-bienvenue-l1";

const ok = (data: unknown) => ({ data, error: null });

/** Serveur simulé : mêmes règles que claim_gems / spend_gems (migration 0002), lues dans les tables du faux client. */
function installGemServer(fake: FakeSupabase) {
  const claimed = new Set<string>();
  const stats = () => fake.tables.user_stats[0] as { gems: number; streak_freezes: number; equipped_outfit: string | null };
  const PRICES: Record<string, number> = { streak_freeze: 200, hearts_refill: 350, streak_repair: 400, "outfit:cap": 300, "outfit:crown": 800 };
  const order: string[] = [];
  fake.rpcHandlers.claim_gems = ({ source, ref }) => {
    order.push(`claim:${source}:${ref}`);
    const s = stats();
    const key = `${source}|${ref}`;
    if (claimed.has(key)) return ok({ status: "deja_reclame", amount: 0, gems: s.gems });
    const base = String(ref).split("@")[0];
    let amount = 0;
    if (source === "lesson" || source === "perfect_lesson") {
      const row = fake.tables.lesson_completions.find((r) => r.lesson_id === base);
      if (!row || (source === "perfect_lesson" && row.best_mistakes !== 0)) return ok({ status: "non_merite", amount: 0, gems: s.gems });
      amount = 5;
    } else if (source === "quiz_first") {
      if (!fake.tables.quiz_results.some((r) => r.module_id === base)) return ok({ status: "non_merite", amount: 0, gems: s.gems });
      amount = 20;
    } else if (source === "quest") amount = 10;
    else if (source === "chest") amount = 20;
    else if (source === "trophy") amount = [10, 25, 50, 100][Number(String(ref).split(":")[1]) - 1];
    claimed.add(key);
    s.gems += amount;
    return ok({ status: "ok", amount, gems: s.gems });
  };
  fake.rpcHandlers.spend_gems = ({ item }) => {
    const s = stats();
    const price = PRICES[String(item)];
    if (price === undefined) return ok({ status: "inconnu" });
    if (item === "streak_freeze" && s.streak_freezes >= 2) return ok({ status: "max", gems: s.gems, streak_freezes: s.streak_freezes });
    if (s.gems < price) return ok({ status: "insuffisant", price, gems: s.gems });
    s.gems -= price;
    if (item === "streak_freeze") s.streak_freezes += 1;
    const outfit = String(item).startsWith("outfit:") ? String(item).slice(7) : null;
    if (outfit) {
      fake.tables.user_outfits.push({ user_id: USER, outfit_id: outfit });
      s.equipped_outfit = outfit;
    }
    return ok({ status: "ok", price, gems: s.gems, streak_freezes: s.streak_freezes, lives: 5, outfit: s.equipped_outfit });
  };
  // Journal commun écritures + RPC, pour vérifier l'ordre.
  const origFrom = fake.client.from.bind(fake.client);
  (fake.client as unknown as { from: (t: string) => unknown }).from = (table: string) => {
    const query = origFrom(table) as unknown as { upsert: (...a: unknown[]) => unknown };
    const upsert = query.upsert.bind(query);
    query.upsert = (...args: unknown[]) => {
      order.push(`upsert:${table}`);
      return upsert(...args);
    };
    return query;
  };
  return { order, stats, claimed };
}

const progress = (lessons: SyncedProgress["completedLessons"] = {}): SyncedProgress => ({
  completedLessons: lessons,
  completedGames: {},
  startedModules: ["01-bienvenue"],
  lastModuleId: "01-bienvenue",
  passedQuizzes: {},
  xp: 15,
  xpByDay: { [TODAY]: 15 },
  streak: { count: 1, lastDay: TODAY },
  hearts: { count: 5, updatedAt: NOW },
  reviewLog: { day: null, count: 0 },
  missedExercises: {},
});

const localMotivation = (over: Partial<LocalMotivation> = {}): LocalMotivation => ({
  gemsMode: "server",
  gems: 0,
  streakFreezes: 0,
  outfits: [],
  equippedOutfit: null,
  trophies: {},
  quests: { ...emptyQuestState(), day: TODAY },
  ...over,
});

/** Moteur branché comme sync/index.ts : file, fusion, motivation et correction du solde à chaque réponse. */
function harness(fake: FakeSupabase, local: LocalState, wallet = localMotivation()) {
  const state = {
    local,
    wallet,
    queue: [] as QueueOp[],
    base: null as SyncBase | null,
    motivationBase: null as MotivationBase | null,
    switched: false,
  };
  const deps: SyncDeps = {
    client: fake.client,
    now: () => NOW,
    getUserId: () => USER,
    getQueue: () => state.queue,
    setQueue: (q) => {
      state.queue = q;
    },
    getBase: () => state.base,
    setBase: (b) => {
      state.base = b;
    },
    getLocal: () => state.local,
    applyMerged: (next) => {
      state.local = next;
    },
    onProfile: () => {},
    onReferralCount: () => {},
    onRedeemResult: () => {},
    setStatus: () => {},
    onSynced: () => {},
    isNetworkError,
    setTimer: () => () => {},
    motivation: {
      get: () => state.wallet,
      apply: (merged) => {
        state.wallet = merged.local;
        state.switched ||= merged.switched;
      },
      getBase: () => state.motivationBase,
      setBase: (b) => {
        state.motivationBase = b;
      },
    },
    onClaimResult: (claim, response) => {
      const pending = pendingClaimGems(state.queue, claim.id);
      state.wallet = {
        ...state.wallet,
        gems: response?.gems != null ? reconcileGems(response.gems, pending) : Math.max(0, state.wallet.gems - claim.amount),
      };
    },
  };
  const engine = createSyncEngine(deps);
  /** Comme progressStore : le gain s'affiche tout de suite (optimiste), puis part dans la file. */
  const earn = (claims: GemClaim[]) => {
    state.wallet = { ...state.wallet, gems: state.wallet.gems + claims.reduce((n, c) => n + c.amount, 0) };
    engine.claim(claims);
  };
  return { state, engine, earn };
}

const settings = { themeId: "menthe" as const, goal: null, dailyMinutes: 10 as const };

// ---------------------------------------------------------------------------

describe("gemmes serveur : réclamations claim_gems", () => {
  it("références : leçon (1re fois / rejouée), sans faute, quiz 1re réussite, quête, coffre, trophée", () => {
    expect(lessonClaims(LESSON, 0, null).map((c) => [c.source, c.ref, c.amount])).toEqual([
      ["lesson", LESSON, 5],
      ["perfect_lesson", LESSON, 5],
    ]);
    const attempt = newAttemptId(() => 0.5);
    expect(attempt).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(lessonClaims(LESSON, 2, attempt)).toEqual([{ id: `lesson|${LESSON}@${attempt}`, source: "lesson", ref: `${LESSON}@${attempt}`, amount: 5 }]);
    expect(quizClaims("01-bienvenue", true)[0]).toMatchObject({ source: "quiz_first", ref: "01-bienvenue", amount: 20 });
    expect(quizClaims("01-bienvenue", false)).toEqual([]);
    expect(questClaims(TODAY, [{ id: "xp-30", reward: 10 }])[0].ref).toBe("2026-12-03:xp-30");
    expect(chestClaim(TODAY)).toMatchObject({ source: "chest", ref: TODAY, amount: 20 });
    expect(trophyClaims([{ id: "streak", tierIndex: 1, gems: 25 }])[0]).toMatchObject({ ref: "streak:2", amount: 25 });
  });

  it("file : une réclamation passe toujours après une synchro qui n'a pas encore commencé", () => {
    const [claim] = lessonClaims(LESSON, 1, null);
    expect(enqueue([], { type: "claim", claim }).map((q) => q.type)).toEqual(["sync", "claim"]);
    // Synchro déjà en attente : elle lira la leçon, pas besoin d'une deuxième.
    expect(enqueue([{ type: "sync" }], { type: "claim", claim }).map((q) => q.type)).toEqual(["sync", "claim"]);
    // Synchro en cours (elle a peut-être lu l'état avant la leçon) : une nouvelle est ajoutée.
    expect(enqueue([{ type: "sync" }], { type: "claim", claim }, { syncRunning: true }).map((q) => q.type)).toEqual(["sync", "sync", "claim"]);
    // Même réclamation deux fois (double tap, rejeu) : une seule dans la file.
    const twice = enqueue(enqueue([], { type: "claim", claim }), { type: "claim", claim });
    expect(twice.filter((q) => q.type === "claim")).toHaveLength(1);
  });

  it("ordre : lesson_completions est envoyée AVANT claim_gems (sinon non_merite)", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    const server = installGemServer(fake);
    const lessons = { [LESSON]: { completedAt: "2026-12-03T11:00:00.000Z", bestMistakes: 0 } };
    const { state, engine, earn } = harness(fake, { progress: progress(lessons), settings });
    earn(lessonClaims(LESSON, 0, null));
    expect(state.wallet.gems).toBe(10); // optimiste
    expect(await engine.flush()).toBe("done");
    const firstUpsert = server.order.indexOf("upsert:lesson_completions");
    const firstClaim = server.order.findIndex((e) => e.startsWith("claim:"));
    expect(firstUpsert).toBeGreaterThanOrEqual(0);
    expect(firstUpsert).toBeLessThan(firstClaim);
    // Aucune réponse non_merite : chaque réclamation n'est partie qu'une fois.
    expect(fake.rpcCalls.filter((c) => c.fn === "claim_gems")).toHaveLength(2);
    expect(server.stats().gems).toBe(10);
    expect(state.wallet.gems).toBe(10);
    expect(state.queue).toEqual([]);
  });

  it("non_merite : synchro de rattrapage puis un seul nouvel essai", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    const server = installGemServer(fake);
    const lessons = { [LESSON]: { completedAt: "2026-12-03T11:00:00.000Z", bestMistakes: 1 } };
    const { state, engine } = harness(fake, { progress: progress(lessons), settings });
    // File sans synchro devant (ancienne file persistée, par exemple).
    state.queue = [{ type: "claim", claim: lessonClaims(LESSON, 1, null)[0] }];
    expect(await engine.flush()).toBe("done");
    expect(server.order.filter((e) => e.startsWith("claim:"))).toEqual([`claim:lesson:${LESSON}`, `claim:lesson:${LESSON}`]);
    expect(server.order.indexOf("upsert:lesson_completions")).toBeLessThan(server.order.lastIndexOf(`claim:lesson:${LESSON}`));
    expect(server.stats().gems).toBe(5);
  });

  it("solde optimiste corrigé par la réponse du serveur (autre appareil, plafond, réclamations en attente)", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    installGemServer(fake);
    server40(fake);
    const lessons = { [LESSON]: { completedAt: "2026-12-03T11:00:00.000Z", bestMistakes: 2 } };
    const { state, engine, earn } = harness(fake, { progress: progress(lessons), settings }, localMotivation({ gems: 12 }));
    earn(lessonClaims(LESSON, 2, null)); // 12 + 5 affichés
    expect(state.wallet.gems).toBe(17);
    await engine.flush();
    // Le serveur avait 40 (gagnées sur un autre appareil) : 40 + 5 = 45, pas 17.
    expect(state.wallet.gems).toBe(45);

    // Réponse « plafond » : rien n'est crédité, l'optimiste disparaît.
    fake.rpcHandlers.claim_gems = () => ok({ status: "plafond", amount: 0, gems: 45 });
    earn(questClaims(TODAY, [{ id: "xp-30", reward: 10 }]));
    expect(state.wallet.gems).toBe(55);
    await engine.flush();
    expect(state.wallet.gems).toBe(45);

    // Solde = serveur + ce qui attend encore dans la file (hors ligne).
    expect(reconcileGems(45, pendingClaimGems([{ type: "claim", claim: chestClaim(TODAY) }, { type: "sync" }]))).toBe(65);
  });

  it("hors ligne : la réclamation reste dans la file avec la même référence, sans double crédit au retour", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    const server = installGemServer(fake);
    const attempt = newAttemptId();
    const lessons = { [LESSON]: { completedAt: "2026-12-03T11:00:00.000Z", bestMistakes: 1 } };
    const { state, engine, earn } = harness(fake, { progress: progress(lessons), settings });
    fake.setOffline(true);
    earn(lessonClaims(LESSON, 1, attempt));
    expect(await engine.flush()).toBe("offline");
    expect(state.queue.some((q) => q.type === "claim" && q.claim.ref === `${LESSON}@${attempt}`)).toBe(true);
    fake.setOffline(false);
    expect(await engine.flush()).toBe("done");
    // Rejeu de la même réclamation (renvoi après coupure) : deja_reclame, rien de plus.
    engine.claim(lessonClaims(LESSON, 1, attempt));
    await engine.flush();
    expect(server.stats().gems).toBe(5);
    expect(state.wallet.gems).toBe(5);
  });

  it("coffre : montant renvoyé par la RPC (20 côté serveur), pas celui calculé sur l'appareil", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    installGemServer(fake);
    const { engine, earn } = harness(fake, { progress: progress(), settings });
    const chest = chestClaim(TODAY);
    earn([chest]);
    const answer = engine.awaitClaim(chest.id);
    await engine.flush();
    const response = await answer;
    expect(chestOutcome(response, 27)).toEqual({ amount: 20, note: null });
    expect(chestOutcome(null, 20).amount).toBe(20);
    expect(chestOutcome(parseClaimResponse({ status: "deja_reclame", amount: 0, gems: 3 }), 20).amount).toBe(0);
  });
});

function server40(fake: FakeSupabase) {
  (fake.tables.user_stats[0] as { gems: number }).gems = 40;
}

// ---------------------------------------------------------------------------

function memoryWallet(initial: { gemsMode?: "local" | "server"; gems: number; freezes?: number; outfits?: OutfitId[] }) {
  const w = { gemsMode: initial.gemsMode ?? "server", gems: initial.gems, freezes: initial.freezes ?? 0, outfits: initial.outfits ?? [], local: 0 };
  const port: WalletPort = {
    read: () => ({ gemsMode: w.gemsMode, gems: w.gems, streakFreezes: w.freezes, outfits: w.outfits, canRepair: true }),
    setGems: (g) => {
      w.gems = g;
    },
    applyServerPurchase: (p, r, g) => {
      w.gems = g;
      if (p.kind === "freeze") w.freezes = r.streakFreezes ?? w.freezes;
      if (p.kind === "outfit") w.outfits = [...w.outfits, p.id];
    },
    buyLocally: (): ShopOutcome => {
      w.local += 1;
      return { ok: true };
    },
  };
  return { w, port };
}

describe("gemmes serveur : boutique spend_gems", () => {
  const shopFor = (fake: FakeSupabase, port: WalletPort, pending = 0) =>
    createGemShop({ client: fake.client, wallet: port, pendingGems: () => pending, flushClaims: async () => undefined, isNetworkError });

  it("fonds insuffisants côté serveur : achat refusé, solde affiché corrigé, rien n'est donné", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    installGemServer(fake);
    (fake.tables.user_stats[0] as { gems: number }).gems = 120;
    const { w, port } = memoryWallet({ gems: 300 }); // affichage périmé
    const seen: number[] = [];
    const spy: WalletPort = { ...port, setGems: (g) => (seen.push(g), port.setGems(g)) };
    const result = await shopFor(fake, spy).purchase({ kind: "outfit", id: "cap" });
    expect(result).toEqual({ ok: false, reason: "insufficient" });
    expect(seen[0]).toBe(0); // optimiste : 300 - 300
    expect(w.gems).toBe(120); // corrigé par la réponse
    expect(w.outfits).toEqual([]);
    expect(fake.tables.user_outfits).toEqual([]);
  });

  it("achat accepté : solde, gels et tenue viennent de la réponse (+ réclamations en attente)", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    installGemServer(fake);
    (fake.tables.user_stats[0] as { gems: number }).gems = 450;
    const { w, port } = memoryWallet({ gems: 455 });
    expect(await shopFor(fake, port, 5).purchase({ kind: "freeze" })).toEqual({ ok: true });
    expect(w.gems).toBe(255); // 250 serveur + 5 en attente
    expect(w.freezes).toBe(1);
    expect(fake.rpcCalls.at(-1)).toEqual({ fn: "spend_gems", args: { item: "streak_freeze" } });
  });

  it("coupure réseau : rien n'est débité (solde restauré, message hors ligne)", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    installGemServer(fake);
    const { w, port } = memoryWallet({ gems: 500 });
    fake.setOffline(true);
    expect(await shopFor(fake, port).purchase({ kind: "outfit", id: "crown" })).toEqual({ ok: false, reason: "offline" });
    expect(w.gems).toBe(500);
  });

  it("refus évidents sans appel serveur ; invité : règles locales inchangées", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    const { port } = memoryWallet({ gems: 999, freezes: 2, outfits: ["cap"] });
    const shop = shopFor(fake, port);
    const tries: [ShopPurchase, string][] = [
      [{ kind: "freeze" }, "max"],
      [{ kind: "outfit", id: "cap" }, "owned"],
      [{ kind: "hearts", isPro: true }, "pro"],
    ];
    for (const [item, reason] of tries) expect(await shop.purchase(item)).toEqual({ ok: false, reason });
    expect(fake.rpcCalls).toEqual([]);

    const guest = memoryWallet({ gemsMode: "local", gems: 300 });
    expect(await shopFor(fake, guest.port).purchase({ kind: "outfit", id: "cap" })).toEqual({ ok: true });
    expect(guest.w.local).toBe(1);
    expect(fake.rpcCalls).toEqual([]);
  });
});

// ---------------------------------------------------------------------------

describe("gemmes serveur : fusion gels, tenues, trophées, quêtes", () => {
  const server = {
    gems: 140,
    streakFreezes: 2,
    equippedOutfit: "cap",
    outfits: ["cap", "glasses"],
    trophies: [{ trophy_id: "streak", tier: 2, unlocked_at: "2026-12-01T10:00:00.000Z" }],
    quest: { day: TODAY, progress: { "xp-30": 30, "lessons-2": 1 }, rewarded: ["xp-30"], chest_opened: false },
  };

  it("création du compte : les gemmes, gels et tenues de l'invité ne sont PAS importés", () => {
    const guest = localMotivation({ gemsMode: "local", gems: 950, streakFreezes: 2, outfits: ["crown"], equippedOutfit: "crown" });
    const merged = mergeMotivation(guest, { ...server, gems: 0, streakFreezes: 0, equippedOutfit: null, outfits: [], trophies: [], quest: null }, null, {
      today: TODAY,
      pendingGems: 0,
    });
    expect(merged.switched).toBe(true);
    expect(merged.local).toMatchObject({ gemsMode: "server", gems: 0, streakFreezes: 0, outfits: [], equippedOutfit: null });
    expect(merged.push.streakFreezes).toBeUndefined();
  });

  it("gel consommé ici depuis la dernière synchro : envoyé à la baisse ; tenue changée ici : envoyée", () => {
    const local = localMotivation({ streakFreezes: 0, equippedOutfit: "glasses", outfits: ["cap", "glasses"] });
    const merged = mergeMotivation(local, server, { freezes: 1, outfit: "cap" }, { today: TODAY, pendingGems: 10 });
    expect(merged.local.gems).toBe(150);
    expect(merged.local.streakFreezes).toBe(1); // 2 sur le serveur (achat ailleurs) - 1 consommé ici
    expect(merged.push).toMatchObject({ streakFreezes: 1, equippedOutfit: "glasses" });
    expect(merged.local.trophies.streak.tier).toBe(2);
  });

  it("quêtes : progression au maximum, récompenses réunies, écriture seulement si l'appareil est en avance", () => {
    const local = localMotivation({ quests: { day: TODAY, progress: { "lessons-2": 2 }, rewarded: ["lessons-2"], chestOpened: false, combo: 3 } });
    const merged = mergeMotivation(local, server, { freezes: 2, outfit: "cap" }, { today: TODAY, pendingGems: 0 });
    expect(merged.local.quests.progress).toEqual({ "xp-30": 30, "lessons-2": 2 });
    expect(merged.local.quests.rewarded.sort()).toEqual(["lessons-2", "xp-30"]);
    expect(merged.local.quests.combo).toBe(3);
    expect(merged.push.questProgress).toEqual({ day: TODAY, progress: { "xp-30": 30, "lessons-2": 2 }, exists: true });
  });

  it("synchro complète : gemmes du serveur lues, gel poussé à la baisse, jamais d'écriture de gems", async () => {
    const fake = createFakeSupabase(USER, {}, { gamification: true });
    Object.assign(fake.tables.user_stats[0], { gems: 70, streak_freezes: 2 });
    const { state, engine } = harness(fake, { progress: progress(), settings }, localMotivation({ gemsMode: "local", gems: 400, streakFreezes: 0 }));
    engine.request();
    await engine.flush();
    expect(state.switched).toBe(true);
    expect(state.wallet).toMatchObject({ gemsMode: "server", gems: 70, streakFreezes: 2 });
    // Gel consommé ensuite sur l'appareil -> écrit à la baisse.
    state.wallet = { ...state.wallet, streakFreezes: 1 };
    engine.request();
    await engine.flush();
    expect(fake.tables.user_stats[0].streak_freezes).toBe(1);
    expect(JSON.stringify(fake.writes.filter((w) => w.table === "user_stats").map((w) => w.payload))).not.toMatch(/"gems"/);
  });

  it("serveur sans la migration 0002 : rien ne change, les gemmes restent locales", async () => {
    const fake = createFakeSupabase(USER);
    const wallet = localMotivation({ gemsMode: "local", gems: 400 });
    const { state, engine } = harness(fake, { progress: progress(), settings }, wallet);
    engine.request();
    expect(await engine.flush()).toBe("done");
    expect(state.wallet).toBe(wallet);
  });
});
