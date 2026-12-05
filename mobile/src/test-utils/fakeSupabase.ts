// Faux client Supabase en mémoire pour les tests : même API chaînée que supabase-js
// (from().select().eq()…, upsert, update, delete, rpc) et mêmes garde-fous que la migration :
// colonnes protégées refusées, vies achetées jamais augmentées, triggers « meilleure valeur ».
import type { SupabaseClient } from "@supabase/supabase-js";

type Row = Record<string, unknown>;
type Result = { data: unknown; error: unknown; count?: number | null };

const KEYS: Record<string, string[]> = {
  profiles: ["id"],
  user_stats: ["user_id"],
  lesson_completions: ["user_id", "lesson_id"],
  module_starts: ["user_id", "module_id"],
  quiz_results: ["user_id", "module_id"],
  game_completions: ["user_id", "game_id"],
  daily_xp: ["user_id", "day"],
  missed_exercises: ["user_id", "exercise_id"],
  referrals: ["id"],
  user_outfits: ["user_id", "outfit_id"],
  user_aquarium: ["user_id", "item_id"],
  user_trophies: ["user_id", "trophy_id"],
  daily_quests: ["user_id", "day"],
};

const PROFILE_WRITABLE = new Set(["theme", "goal", "daily_minutes"]);
const ms = (v: unknown) => Date.parse(String(v));
const earliest = (a: unknown, b: unknown) => (ms(a) <= ms(b) ? a : b);

/** Triggers « keep_best » de la migration. */
const KEEP_BEST: Record<string, (old: Row, next: Row) => Row> = {
  lesson_completions: (o, n) => ({
    ...n,
    completed_at: earliest(o.completed_at, n.completed_at),
    best_mistakes: Math.min(Number(o.best_mistakes), Number(n.best_mistakes)),
  }),
  module_starts: (o, n) => ({ ...n, started_at: earliest(o.started_at, n.started_at) }),
  quiz_results: (o, n) => ({
    ...n,
    passed_at: earliest(o.passed_at, n.passed_at),
    best_score: Math.max(Number(o.best_score), Number(n.best_score)),
  }),
  game_completions: (o, n) => ({
    ...n,
    completed_at: earliest(o.completed_at, n.completed_at),
    best_score: Math.max(Number(o.best_score), Number(n.best_score)),
  }),
};

export const NETWORK_ERROR = { message: "TypeError: Network request failed", details: "", hint: "", code: "" };

export interface FakeSupabase {
  client: SupabaseClient;
  tables: Record<string, Row[]>;
  /** Simule l'absence de réseau : toutes les requêtes échouent. */
  setOffline: (offline: boolean) => void;
  /** Écritures reçues (table, opération, données). */
  writes: { table: string; op: string; payload: unknown }[];
  /** Réponse de la prochaine RPC (par nom). */
  rpcResponses: Record<string, Result>;
  /** Serveur simulé : la RPC est calculée à partir des tables (prioritaire sur rpcResponses). */
  rpcHandlers: Record<string, (args: Record<string, unknown>) => Result>;
  rpcCalls: { fn: string; args: unknown }[];
  /** Edge Functions simulées : statut HTTP et corps renvoyés, ou « network » (injoignable). */
  functionHandlers: Record<string, (body: Record<string, unknown>) => { status: number; body: unknown } | "network">;
  functionCalls: { name: string; body: unknown }[];
}

export interface FakeOptions {
  /** Migration 0002 installée : colonnes gems / streak_freezes / equipped_outfit dans user_stats. */
  gamification?: boolean;
}

export function createFakeSupabase(userId: string, profile: Partial<Row> = {}, options: FakeOptions = {}): FakeSupabase {
  const now = "2026-12-01T10:00:00.000Z";
  const tables: Record<string, Row[]> = {
    profiles: [
      {
        id: userId,
        pseudo: null,
        theme: "menthe",
        goal: null,
        daily_minutes: 10,
        referral_code: "K7PQ2M",
        referred_by: null,
        pro_until: null,
        energy_until: null,
        pseudo_changed_at: null,
        created_at: now,
        updated_at: now,
        ...profile,
      },
    ],
    user_stats: [
      {
        user_id: userId,
        xp: 0,
        streak_count: 0,
        streak_last_day: null,
        lives: 5,
        lives_updated_at: now,
        extra_lives: 0,
        review_day: null,
        review_count: 0,
        last_module_id: null,
        ...(options.gamification ? { gems: 0, streak_freezes: 0, equipped_outfit: null } : {}),
      },
    ],
    lesson_completions: [],
    module_starts: [],
    quiz_results: [],
    game_completions: [],
    daily_xp: [],
    missed_exercises: [],
    referrals: [],
    user_outfits: [],
    user_aquarium: [],
    user_trophies: [],
    daily_quests: [],
  };
  let offline = false;
  const writes: FakeSupabase["writes"] = [];
  const rpcResponses: FakeSupabase["rpcResponses"] = {};
  const rpcCalls: FakeSupabase["rpcCalls"] = [];
  const rpcHandlers: FakeSupabase["rpcHandlers"] = {};
  const functionHandlers: FakeSupabase["functionHandlers"] = {};
  const functionCalls: FakeSupabase["functionCalls"] = [];

  class Query implements PromiseLike<Result> {
    private filters: ((row: Row) => boolean)[] = [];
    private op: "select" | "upsert" | "insert" | "update" | "delete" = "select";
    private payload: unknown = null;
    private mode: "many" | "single" | "maybe" = "many";
    private head = false;

    constructor(private readonly table: string) {}

    select(_columns?: string, options?: { count?: string; head?: boolean }) {
      this.head = !!options?.head;
      return this;
    }
    eq(column: string, value: unknown) {
      this.filters.push((r) => r[column] === value);
      return this;
    }
    gte(column: string, value: unknown) {
      this.filters.push((r) => String(r[column]) >= String(value));
      return this;
    }
    in(column: string, values: unknown[]) {
      this.filters.push((r) => values.includes(r[column]));
      return this;
    }
    single() {
      this.mode = "single";
      return this;
    }
    maybeSingle() {
      this.mode = "maybe";
      return this;
    }
    upsert(rows: Row | Row[]) {
      this.op = "upsert";
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    insert(rows: Row | Row[]) {
      this.op = "insert";
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }
    update(patch: Row) {
      this.op = "update";
      this.payload = patch;
      return this;
    }
    delete() {
      this.op = "delete";
      return this;
    }
    then<A = Result, B = never>(onOk?: ((value: Result) => A | PromiseLike<A>) | null, onErr?: ((reason: unknown) => B | PromiseLike<B>) | null) {
      return Promise.resolve().then(() => this.exec()).then(onOk, onErr);
    }

    private exec(): Result {
      if (offline) return { data: null, error: NETWORK_ERROR };
      const rows = tables[this.table];
      // RLS : uniquement les lignes de l'utilisateur.
      const own = (r: Row) => (this.table === "profiles" ? r.id === userId : this.table === "referrals" ? r.referrer_id === userId || r.referee_id === userId : r.user_id === userId);
      const matches = (r: Row) => own(r) && this.filters.every((f) => f(r));
      switch (this.op) {
        case "select": {
          const found = rows.filter(matches).map((r) => ({ ...r }));
          if (this.head) return { data: null, error: null, count: found.length };
          if (this.mode === "single") return found.length === 1 ? { data: found[0], error: null } : { data: null, error: { code: "PGRST116" } };
          if (this.mode === "maybe") return { data: found[0] ?? null, error: null };
          return { data: found, error: null };
        }
        case "upsert": {
          writes.push({ table: this.table, op: "upsert", payload: this.payload });
          for (const next of this.payload as Row[]) {
            if (next.user_id !== userId) return { data: null, error: { code: "42501", message: "RLS" } };
            const keys = KEYS[this.table];
            const i = rows.findIndex((r) => keys.every((k) => r[k] === next[k]));
            if (i === -1) rows.push({ ...next });
            else rows[i] = KEEP_BEST[this.table] ? KEEP_BEST[this.table](rows[i], { ...rows[i], ...next }) : { ...rows[i], ...next };
          }
          return { data: null, error: null };
        }
        case "insert": {
          writes.push({ table: this.table, op: "insert", payload: this.payload });
          for (const next of this.payload as Row[]) {
            if (next.user_id !== userId) return { data: null, error: { code: "42501", message: "RLS" } };
            const keys = KEYS[this.table];
            if (rows.some((r) => keys.every((k) => r[k] === next[k]))) return { data: null, error: { code: "23505", message: "duplicate key" } };
            rows.push({ ...next });
          }
          return { data: null, error: null };
        }
        case "update": {
          const patch = this.payload as Row;
          writes.push({ table: this.table, op: "update", payload: patch });
          if (this.table === "profiles" && Object.keys(patch).some((k) => !PROFILE_WRITABLE.has(k))) {
            return { data: null, error: { code: "42501", message: "permission denied" } };
          }
          for (let i = 0; i < rows.length; i++) {
            if (!matches(rows[i])) continue;
            if (this.table === "user_stats" && "gems" in patch) {
              return { data: null, error: { code: "42501", message: "Les gemmes ne sont modifiables que par le serveur" } };
            }
            if (this.table === "user_stats" && Number(patch.streak_freezes ?? -1) > Number(rows[i].streak_freezes ?? 0)) {
              return { data: null, error: { code: "42501", message: "Les gels s'achètent avec spend_gems" } };
            }
            if (this.table === "user_stats" && Number(patch.extra_lives ?? 0) > Number(rows[i].extra_lives)) {
              return { data: null, error: { code: "42501", message: "Les vies achetées ne peuvent être créditées que par le serveur" } };
            }
            rows[i] = { ...rows[i], ...patch };
          }
          return { data: null, error: null };
        }
        case "delete": {
          writes.push({ table: this.table, op: "delete", payload: null });
          tables[this.table] = rows.filter((r) => !matches(r));
          return { data: null, error: null };
        }
      }
    }
  }

  const client = {
    from: (table: string) => new Query(table),
    rpc: async (fn: string, args: unknown) => {
      rpcCalls.push({ fn, args });
      if (offline) return { data: null, error: NETWORK_ERROR };
      if (rpcHandlers[fn]) return rpcHandlers[fn]((args ?? {}) as Record<string, unknown>);
      return rpcResponses[fn] ?? { data: null, error: { code: "PGRST202", message: "fonction absente" } };
    },
    // Même forme que supabase-js : FunctionsHttpError (context = Response) ou FunctionsFetchError.
    functions: {
      invoke: async (name: string, options?: { body?: Record<string, unknown> }) => {
        const body = options?.body ?? {};
        functionCalls.push({ name, body });
        const handler = functionHandlers[name];
        const outcome = offline || !handler ? "network" : handler(body);
        if (outcome === "network") {
          const error = Object.assign(new Error("Failed to send a request to the Edge Function"), { name: "FunctionsFetchError", context: {} });
          return { data: null, error };
        }
        if (outcome.status >= 200 && outcome.status < 300) return { data: outcome.body, error: null };
        const context = { status: outcome.status, json: async () => outcome.body };
        const error = Object.assign(new Error("Edge Function returned a non-2xx status code"), { name: "FunctionsHttpError", context });
        return { data: null, error, response: context };
      },
    },
  } as unknown as SupabaseClient;

  return {
    client,
    tables,
    setOffline: (value) => {
      offline = value;
    },
    writes,
    rpcResponses,
    rpcHandlers,
    rpcCalls,
    functionHandlers,
    functionCalls,
  };
}
