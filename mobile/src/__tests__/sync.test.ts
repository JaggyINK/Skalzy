import { createSyncEngine, type SyncDeps } from "../services/sync/engine";
import { heartsToStats, progressToRows, type SyncedProgress } from "../services/sync/mapping";
import { type LocalState, mergeStreak, mergeWithServer, type SyncBase } from "../services/sync/merge";
import { enqueue, type QueueOp } from "../services/sync/queue";
import { fetchSnapshot, pushPlan, updateProfile } from "../services/sync/remote";
import { isNetworkError } from "../services/supabase/errors";
import { createFakeSupabase } from "../test-utils/fakeSupabase";

const USER = "11111111-1111-1111-1111-111111111111";
const NOW = Date.parse("2026-12-03T12:00:00.000Z");
const TODAY = "2026-12-03";

const emptyProgress = (): SyncedProgress => ({
  completedLessons: {},
  completedGames: {},
  startedModules: [],
  lastModuleId: null,
  passedQuizzes: {},
  xp: 0,
  xpByDay: {},
  streak: { count: 0, lastDay: null },
  hearts: { count: 5, updatedAt: NOW },
  reviewLog: { day: null, count: 0 },
  missedExercises: {},
});

/** Progression d'un invité qui a fait 2 leçons, 1 quiz et 1 mini-jeu. */
const guestProgress = (): SyncedProgress => ({
  ...emptyProgress(),
  completedLessons: {
    "01-bienvenue-l1": { completedAt: "2026-12-02T09:00:00.000Z", bestMistakes: 2 },
    "01-bienvenue-l2": { completedAt: "2026-12-03T09:00:00.000Z", bestMistakes: 0 },
  },
  completedGames: { "01-bienvenue-g1": { completedAt: "2026-12-03T09:30:00.000Z", bestScore: 0.8 } },
  startedModules: ["01-bienvenue", "05-niche"],
  lastModuleId: "05-niche",
  passedQuizzes: { "01-bienvenue": { passedAt: "2026-12-03T10:00:00.000Z", score: 0.8571 } },
  xp: 75,
  xpByDay: { "2026-12-02": 30, [TODAY]: 45 },
  streak: { count: 2, lastDay: TODAY },
  hearts: { count: 3, updatedAt: NOW - 60_000 },
  reviewLog: { day: TODAY, count: 1 },
  missedExercises: { "ex-42": { count: 2, lastMissedAt: NOW - 3_600_000 } },
});

const local = (progress: SyncedProgress, settings: Partial<LocalState["settings"]> = {}): LocalState => ({
  progress,
  settings: { themeId: "corail", goal: "lancer", dailyMinutes: 15, ...settings },
});

// ---------------------------------------------------------------------------
// Mapping store -> lignes SQL
// ---------------------------------------------------------------------------

describe("synchro : mapping du store vers les lignes SQL", () => {
  const rows = progressToRows(USER, guestProgress(), NOW);

  it("une ligne par leçon, quiz, jeu, jour d'XP, exercice raté, avec user_id", () => {
    expect(rows.lessons).toEqual([
      { user_id: USER, lesson_id: "01-bienvenue-l1", completed_at: "2026-12-02T09:00:00.000Z", best_mistakes: 2 },
      { user_id: USER, lesson_id: "01-bienvenue-l2", completed_at: "2026-12-03T09:00:00.000Z", best_mistakes: 0 },
    ]);
    expect(rows.games).toEqual([{ user_id: USER, game_id: "01-bienvenue-g1", completed_at: "2026-12-03T09:30:00.000Z", best_score: 0.8 }]);
    expect(rows.dailyXp).toEqual([
      { user_id: USER, day: "2026-12-02", xp: 30 },
      { user_id: USER, day: TODAY, xp: 45 },
    ]);
    expect(rows.missed).toEqual([
      { user_id: USER, exercise_id: "ex-42", miss_count: 2, last_missed_at: new Date(NOW - 3_600_000).toISOString() },
    ]);
  });

  it("score de quiz arrondi comme numeric(4,3), borné entre 0 et 1", () => {
    expect(rows.quizzes[0].best_score).toBe(0.857);
    const out = progressToRows(USER, { ...emptyProgress(), passedQuizzes: { m: { passedAt: "x", score: 1.4 } } }, NOW);
    expect(out.quizzes[0].best_score).toBe(1);
  });

  it("modules démarrés : l'ordre local devient started_at croissant", () => {
    expect(rows.modules.map((r) => r.module_id)).toEqual(["01-bienvenue", "05-niche"]);
    expect(Date.parse(rows.modules[0].started_at)).toBeLessThan(Date.parse(rows.modules[1].started_at));
  });

  it("user_stats : XP, série, vies, révisions, dernier module", () => {
    expect(rows.stats).toEqual({
      xp: 75,
      streak_count: 2,
      streak_last_day: TODAY,
      lives: 3,
      extra_lives: 0,
      lives_updated_at: new Date(NOW - 60_000).toISOString(),
      review_day: TODAY,
      review_count: 1,
      last_module_id: "05-niche",
    });
  });

  it("vies achetées : jamais augmentées par l'app, consommées en premier", () => {
    // 8 vies locales dont 3 achetées connues du serveur.
    expect(heartsToStats({ count: 8, updatedAt: NOW }, 3)).toMatchObject({ lives: 5, extra_lives: 3 });
    // 7 vies : une vie achetée consommée.
    expect(heartsToStats({ count: 7, updatedAt: NOW }, 3)).toMatchObject({ lives: 5, extra_lives: 2 });
    // Pack acheté en local (achat simulé) : le serveur n'en sait rien, on n'invente pas de crédit.
    expect(heartsToStats({ count: 10, updatedAt: NOW }, 0)).toMatchObject({ lives: 5, extra_lives: 0 });
  });

  it("vies achetées : jamais perdues par la répartition (audit 2)", () => {
    // Pack acheté à 0 vie : serveur 0 + 5 (webhook), local 5 -> rien ne bouge.
    expect(heartsToStats({ count: 5, updatedAt: NOW }, 5, 0)).toMatchObject({ lives: 0, extra_lives: 5 });
    // Pack acheté à 2 vies : serveur 2 + 5, local 7 -> 2 + 5 (avant : 5 + 2, puis 3 vies perdues).
    expect(heartsToStats({ count: 7, updatedAt: NOW }, 5, 2)).toMatchObject({ lives: 2, extra_lives: 5 });
    // 3 vies perdues depuis : les achetées partent en premier.
    expect(heartsToStats({ count: 4, updatedAt: NOW }, 5, 2)).toMatchObject({ lives: 2, extra_lives: 2 });
    // Recharge naturelle depuis la dernière synchro : les achetées restent intactes.
    expect(heartsToStats({ count: 8, updatedAt: NOW }, 5, 2)).toMatchObject({ lives: 3, extra_lives: 5 });
  });

  it("aucun champ protégé dans les lignes (pro_until, energy_until, referral_code, referred_by)", () => {
    const json = JSON.stringify(rows);
    for (const field of ["pro_until", "energy_until", "referral_code", "referred_by"]) expect(json).not.toContain(field);
  });
});

// ---------------------------------------------------------------------------
// Fusion invité -> compte
// ---------------------------------------------------------------------------

/** Applique un plan sur un instantané serveur en reproduisant les triggers (pour tester l'idempotence). */
async function serverAfter(snapshotUser: string, setup: (fake: ReturnType<typeof createFakeSupabase>) => void = () => {}) {
  const fake = createFakeSupabase(snapshotUser);
  setup(fake);
  return fake;
}

describe("synchro : fusion de la progression invitée dans le compte", () => {
  it("compte neuf : tout est envoyé, les réglages de l'invité deviennent ceux du compte", async () => {
    const fake = await serverAfter(USER);
    const server = await fetchSnapshot(fake.client, USER, TODAY);
    const result = mergeWithServer(local(guestProgress()), server, null, { now: NOW });

    expect(result.local.progress.xp).toBe(75);
    expect(result.local.settings).toEqual({ themeId: "corail", goal: "lancer", dailyMinutes: 15 });
    expect(result.push.lessons).toHaveLength(2);
    expect(result.push.quizzes).toHaveLength(1);
    expect(result.push.games).toHaveLength(1);
    expect(result.push.modules).toHaveLength(2);
    expect(result.push.dailyXp).toHaveLength(2);
    expect(result.push.missed).toHaveLength(1);
    expect(result.push.stats).toMatchObject({ xp: 75, streak_count: 2, lives: 3 });
    expect(result.push.profile).toEqual({ theme: "corail", goal: "lancer", daily_minutes: 15 });

    await pushPlan(fake.client, USER, result.push);
    expect(fake.tables.lesson_completions).toHaveLength(2);
    expect(fake.tables.user_stats[0]).toMatchObject({ xp: 75, streak_count: 2, lives: 3, last_module_id: "05-niche" });
    expect(fake.tables.profiles[0]).toMatchObject({ theme: "corail", goal: "lancer", daily_minutes: 15, pro_until: null });
  });

  it("compte existant : union sans rien perdre (meilleur score, 1re date, XP additionnés, série fusionnée)", async () => {
    const fake = await serverAfter(USER, (f) => {
      f.tables.profiles[0] = { ...f.tables.profiles[0], theme: "indigo", goal: "scaler", daily_minutes: 20 };
      f.tables.user_stats[0] = { ...f.tables.user_stats[0], xp: 500, streak_count: 6, streak_last_day: "2026-12-01", last_module_id: "10-site" };
      f.tables.lesson_completions.push(
        { user_id: USER, lesson_id: "01-bienvenue-l1", completed_at: "2026-11-20T09:00:00.000Z", best_mistakes: 4 },
        { user_id: USER, lesson_id: "10-site-l1", completed_at: "2026-11-30T09:00:00.000Z", best_mistakes: 1 },
      );
      f.tables.quiz_results.push({ user_id: USER, module_id: "01-bienvenue", passed_at: "2026-11-21T09:00:00.000Z", best_score: "0.750" });
      f.tables.module_starts.push({ user_id: USER, module_id: "10-site", started_at: "2026-11-29T09:00:00.000Z" });
      f.tables.daily_xp.push({ user_id: USER, day: TODAY, xp: 20 });
    });
    const server = await fetchSnapshot(fake.client, USER, TODAY);
    const { local: merged, push } = mergeWithServer(local(guestProgress()), server, null, { now: NOW });
    const p = merged.progress;

    // XP : 500 sur le compte + 75 gagnés en invité.
    expect(p.xp).toBe(575);
    expect(p.xpByDay[TODAY]).toBe(65);
    // Leçon faite des deux côtés : 1re date (serveur), moins d'erreurs (invité).
    expect(p.completedLessons["01-bienvenue-l1"]).toEqual({ completedAt: "2026-11-20T09:00:00.000Z", bestMistakes: 2 });
    expect(p.completedLessons["10-site-l1"]).toBeDefined();
    // Quiz : meilleur score (invité 0,857), 1re date (serveur).
    expect(p.passedQuizzes["01-bienvenue"]).toEqual({ passedAt: "2026-11-21T09:00:00.000Z", score: 0.857 });
    // Modules : ordre serveur puis modules de l'invité.
    expect(p.startedModules).toEqual(["10-site", "01-bienvenue", "05-niche"]);
    // Série : 6 jours jusqu'au 1er + 2 jours (2 et 3 déc.) qui suivent = 8 jours.
    expect(p.streak).toEqual({ count: 8, lastDay: TODAY });
    // Réglages : ceux du compte existant.
    expect(merged.settings).toEqual({ themeId: "indigo", goal: "scaler", dailyMinutes: 20 });
    expect(push.profile).toBeNull();
    // Seul ce qui change part au serveur.
    expect(push.lessons.map((r) => r.lesson_id).sort()).toEqual(["01-bienvenue-l1", "01-bienvenue-l2"]);
    expect(push.modules.map((r) => r.module_id)).toEqual(["01-bienvenue", "05-niche"]);
  });

  it("idempotent : une 2e synchro après le push n'envoie plus rien et ne recompte pas l'XP", async () => {
    const fake = await serverAfter(USER, (f) => {
      f.tables.user_stats[0] = { ...f.tables.user_stats[0], xp: 500 };
    });
    const first = mergeWithServer(local(guestProgress()), await fetchSnapshot(fake.client, USER, TODAY), null, { now: NOW });
    await pushPlan(fake.client, USER, first.push);

    const second = mergeWithServer(first.local, await fetchSnapshot(fake.client, USER, TODAY), first.base, { now: NOW + 1000 });
    expect(second.local.progress.xp).toBe(575);
    expect(second.push.stats).toBeNull();
    expect(second.push.lessons).toEqual([]);
    expect(second.push.modules).toEqual([]);
    expect(second.push.dailyXp).toEqual([]);
    expect(second.push.missed).toEqual([]);
  });

  it("push raté (hors ligne) : la synchro suivante n'ajoute pas deux fois les XP", async () => {
    const fake = await serverAfter(USER, (f) => {
      f.tables.user_stats[0] = { ...f.tables.user_stats[0], xp: 500 };
    });
    const first = mergeWithServer(local(guestProgress()), await fetchSnapshot(fake.client, USER, TODAY), null, { now: NOW });
    // Appliqué localement, mais le push n'est jamais arrivé : seule la base « pending » est enregistrée.
    const retry = mergeWithServer(first.local, await fetchSnapshot(fake.client, USER, TODAY), first.pendingBase, { now: NOW });
    expect(retry.local.progress.xp).toBe(575);
    expect(retry.push.stats?.xp).toBe(575);
  });

  it("nouvel appareil : la progression serveur est récupérée, rien n'est renvoyé", async () => {
    const fake = await serverAfter(USER, (f) => {
      f.tables.profiles[0] = { ...f.tables.profiles[0], theme: "lime", goal: "side", daily_minutes: 5 };
      f.tables.user_stats[0] = { ...f.tables.user_stats[0], xp: 240, streak_count: 3, streak_last_day: TODAY, lives: 2, lives_updated_at: new Date(NOW - 1000).toISOString() };
      f.tables.lesson_completions.push({ user_id: USER, lesson_id: "02-prerequis-l1", completed_at: "2026-12-01T09:00:00.000Z", best_mistakes: 0 });
      f.tables.missed_exercises.push({ user_id: USER, exercise_id: "ex-7", miss_count: 1, last_missed_at: "2026-12-01T09:00:00.000Z" });
    });
    const fresh = local(emptyProgress(), { themeId: "menthe", goal: null, dailyMinutes: 10 });
    const { local: merged, push } = mergeWithServer(fresh, await fetchSnapshot(fake.client, USER, TODAY), null, { now: NOW });
    expect(merged.progress.xp).toBe(240);
    expect(merged.progress.streak).toEqual({ count: 3, lastDay: TODAY });
    expect(merged.progress.completedLessons["02-prerequis-l1"]).toBeDefined();
    expect(merged.progress.missedExercises["ex-7"]).toEqual({ count: 1, lastMissedAt: Date.parse("2026-12-01T09:00:00.000Z") });
    expect(merged.settings).toEqual({ themeId: "lime", goal: "side", dailyMinutes: 5 });
    expect(push.lessons).toEqual([]);
    expect(push.profile).toBeNull();
  });

  it("exercice réussi en révision depuis la dernière synchro : supprimé du serveur", async () => {
    const fake = await serverAfter(USER, (f) => {
      f.tables.missed_exercises.push({ user_id: USER, exercise_id: "ex-7", miss_count: 1, last_missed_at: "2026-12-01T09:00:00.000Z" });
    });
    const base: SyncBase = {
      xp: 0,
      xpByDay: {},
      hearts: { count: 5, updatedAt: NOW },
      lastModuleId: null,
      missedIds: ["ex-7"],
      settings: { themeId: "corail", goal: "lancer", dailyMinutes: 15 },
    };
    const result = mergeWithServer(local(emptyProgress()), await fetchSnapshot(fake.client, USER, TODAY), base, { now: NOW });
    expect(result.push.missedDeletes).toEqual(["ex-7"]);
    expect(result.local.progress.missedExercises).toEqual({});
    await pushPlan(fake.client, USER, result.push);
    expect(fake.tables.missed_exercises).toEqual([]);
  });

  it("série : périodes disjointes -> la plus récente ; qui se touchent -> union", () => {
    expect(mergeStreak({ count: 3, lastDay: "2026-12-03" }, { count: 10, lastDay: "2026-11-20" })).toEqual({ count: 3, lastDay: "2026-12-03" });
    expect(mergeStreak({ count: 2, lastDay: "2026-12-03" }, { count: 5, lastDay: "2026-12-02" })).toEqual({ count: 6, lastDay: "2026-12-03" });
    expect(mergeStreak({ count: 0, lastDay: null }, { count: 4, lastDay: "2026-12-03" })).toEqual({ count: 4, lastDay: "2026-12-03" });
  });

  it("profil : seuls thème, objectif et minutes sont écrits (liste blanche ; le pseudo passe par set_my_pseudo)", async () => {
    const fake = createFakeSupabase(USER);
    await updateProfile(fake.client, USER, { pseudo: "Léa", theme: "lime", pro_until: "2099-01-01" } as never);
    expect(fake.writes.at(-1)?.payload).toEqual({ theme: "lime" });
    expect(fake.tables.profiles[0]).toMatchObject({ pseudo: null, theme: "lime", pro_until: null });
  });
});

// ---------------------------------------------------------------------------
// Moteur + file d'attente hors ligne (client Supabase mocké)
// ---------------------------------------------------------------------------

function engineHarness(fake: ReturnType<typeof createFakeSupabase>, initial: LocalState) {
  const state = {
    local: initial,
    energyUntil: null as number | null,
    queue: [] as QueueOp[],
    base: null as SyncBase | null,
    status: "idle",
    proUntil: null as number | null,
    referralCount: -1,
    userId: USER as string | null,
  };
  const deps: SyncDeps = {
    client: fake.client,
    now: () => NOW,
    getUserId: () => state.userId,
    getQueue: () => state.queue,
    setQueue: (q) => {
      state.queue = q;
    },
    getBase: () => state.base,
    setBase: (b) => {
      state.base = b;
    },
    getLocal: () => state.local,
    applyMerged: (next, energy) => {
      state.local = next;
      state.energyUntil = energy;
    },
    onProfile: (p) => {
      state.proUntil = p.pro_until ? Date.parse(p.pro_until) : null;
    },
    onReferralCount: (n) => {
      state.referralCount = n;
    },
    onRedeemResult: () => {},
    setStatus: (s) => {
      state.status = s;
    },
    onSynced: () => {},
    isNetworkError,
    setTimer: () => () => {},
  };
  return { state, engine: createSyncEngine(deps) };
}

describe("synchro : moteur et file d'attente hors ligne", () => {
  it("1re synchro : fusionne l'invité, lit pro_until sans jamais l'écrire", async () => {
    const fake = createFakeSupabase(USER, { pro_until: "2026-12-06T12:00:00.000Z", energy_until: "2026-12-04T12:00:00.000Z" });
    const { state, engine } = engineHarness(fake, local(guestProgress()));
    engine.request();
    expect(await engine.flush()).toBe("done");
    expect(state.queue).toEqual([]);
    expect(state.status).toBe("idle");
    expect(state.proUntil).toBe(Date.parse("2026-12-06T12:00:00.000Z"));
    expect(state.energyUntil).toBe(Date.parse("2026-12-04T12:00:00.000Z"));
    expect(state.referralCount).toBe(0);
    expect(fake.tables.user_stats[0].xp).toBe(75);
    expect(state.base?.xp).toBe(75);
    const written = JSON.stringify(fake.writes.map((w) => w.payload));
    expect(written).not.toMatch(/pro_until|energy_until|referral_code|referred_by/);
  });

  it("hors ligne : la file est gardée, puis rejouée au retour du réseau", async () => {
    const fake = createFakeSupabase(USER);
    const { state, engine } = engineHarness(fake, local(guestProgress()));
    fake.setOffline(true);
    engine.request();
    engine.request({ type: "profile", patch: { goal: "side" } });
    expect(await engine.flush()).toBe("offline");
    expect(state.status).toBe("offline");
    expect(state.queue.map((op) => op.type)).toEqual(["sync", "profile"]);

    fake.setOffline(false);
    expect(await engine.flush()).toBe("done");
    expect(state.queue).toEqual([]);
    expect(fake.tables.profiles[0].goal).toBe("side");
    expect(fake.tables.lesson_completions).toHaveLength(2);
  });

  it("refus du serveur (schéma absent...) : l'opération est abandonnée, l'app continue", async () => {
    const fake = createFakeSupabase(USER);
    const { state, engine } = engineHarness(fake, local(guestProgress()));
    fake.tables.profiles.length = 0; // profil introuvable -> erreur non réseau
    engine.request();
    expect(await engine.flush()).toBe("error");
    expect(state.queue).toEqual([]);
    expect(state.status).toBe("error");
  });

  it("invité : rien ne part tant qu'aucun compte n'est connecté", async () => {
    const fake = createFakeSupabase(USER);
    const { state, engine } = engineHarness(fake, local(guestProgress()));
    state.userId = null;
    engine.request({ type: "redeem", code: "ABCDEF" });
    expect(await engine.flush()).toBe("skipped");
    expect(state.queue).toEqual([{ type: "redeem", code: "ABCDEF" }]);
    expect(fake.rpcCalls).toEqual([]);
  });

  it("file : synchro unique, profils regroupés, réinitialisation avant la synchro", () => {
    let q: QueueOp[] = [];
    q = enqueue(q, { type: "sync" });
    q = enqueue(q, { type: "sync" });
    q = enqueue(q, { type: "profile", patch: { goal: "lancer" } });
    q = enqueue(q, { type: "profile", patch: { goal: "side", theme: "lime" } });
    expect(q).toEqual([{ type: "sync" }, { type: "profile", patch: { goal: "side", theme: "lime" } }]);
    q = enqueue(q, { type: "resetRemote" });
    expect(q.map((op) => op.type)).toEqual(["profile", "resetRemote", "sync"]);
    q = enqueue(q, { type: "redeem", code: "K7PQ2M" });
    expect(q[0]).toEqual({ type: "redeem", code: "K7PQ2M" });
  });
});

describe("synchro : réponse perdue (2e audit)", () => {
  const T = Date.parse("2026-12-05T10:00:00Z");
  const profileRow = { id: "u1", pseudo: null, theme: "menthe", goal: null, daily_minutes: 10, referral_code: "X", referred_by: null, pro_until: null, energy_until: null, created_at: "2026-01-01T00:00:00Z", updated_at: "" };
  const settingsOf = { themeId: "menthe", goal: null, dailyMinutes: 10 } as const;
  const prog = (o: Partial<SyncedProgress> = {}) =>
    ({ completedLessons: {}, completedGames: {}, startedModules: [], lastModuleId: null, passedQuizzes: {}, xp: 0, xpByDay: {}, streak: { count: 0, lastDay: null }, hearts: { count: 5, updatedAt: T }, reviewLog: { day: null, count: 0 }, missedExercises: {}, ...o }) as SyncedProgress;
  const statsRow = (xp: number) => ({ user_id: "u1", xp, streak_count: 0, streak_last_day: null, lives: 5, lives_updated_at: new Date(T).toISOString(), extra_lives: 0, review_day: null, review_count: 0, last_module_id: null });
  const snapshot = (xp: number, dayXp: number) =>
    ({ profile: profileRow, stats: statsRow(xp), lessons: [], modules: [], quizzes: [], games: [], dailyXp: [{ user_id: "u1", day: "2026-12-05", xp: dayXp }], missed: [] }) as never;

  it("XP appliquée par le serveur mais réponse perdue : pas comptée deux fois", () => {
    const base = { xp: 100, xpByDay: { "2026-12-05": 10 }, hearts: { count: 5, updatedAt: T }, lastModuleId: null, missedIds: [], settings: settingsOf } as SyncBase;
    const local = { progress: prog({ xp: 120, xpByDay: { "2026-12-05": 30 } }), settings: settingsOf } as unknown as LocalState;
    const first = mergeWithServer(local, snapshot(100, 10), base, { now: T });
    expect(first.push.stats?.xp).toBe(120);
    // Le serveur a appliqué 120 / 30, mais la base reste « en attente » : la synchro suivante doit le voir.
    const second = mergeWithServer(first.local, snapshot(120, 30), first.pendingBase, { now: T });
    expect(second.local.progress.xp).toBe(120);
    expect(second.local.progress.xpByDay["2026-12-05"]).toBe(30);
    // Écriture jamais arrivée : les XP gagnées sont bien envoyées.
    const lost = mergeWithServer(first.local, snapshot(100, 10), first.pendingBase, { now: T });
    expect(lost.local.progress.xp).toBe(120);
  });

  it("historique d'XP au-delà de 30 jours : gardé, jamais remis à 0 ni renvoyé", () => {
    const base = { xp: 60, xpByDay: { "2026-10-01": 50 }, hearts: { count: 5, updatedAt: T }, lastModuleId: null, missedIds: [], settings: settingsOf } as SyncBase;
    const local = { progress: prog({ xp: 60, xpByDay: { "2026-10-01": 50, "2026-12-05": 10 } }), settings: settingsOf } as unknown as LocalState;
    const result = mergeWithServer(local, snapshot(50, 0), base, { now: T });
    expect(result.local.progress.xpByDay["2026-10-01"]).toBe(50);
    expect(result.push.dailyXp.some((r) => r.day === "2026-10-01")).toBe(false);
  });
});
