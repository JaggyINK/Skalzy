// Moteur de synchro : vide la file d'attente vers Supabase, dans l'ordre, et réessaie plus tard
// en cas de coupure réseau. Toutes les dépendances sont injectées (stores, client, horloge) :
// voir sync/index.ts pour le branchement réel et __tests__/sync.test.ts pour les mocks.
import type { SupabaseClient } from "@supabase/supabase-js";

import { dayKey } from "../../lib/gamification";
import { createServerReferralService, type RedeemResult } from "../referrals";
import type { ProfileRow } from "../supabase/types";
import { toMs } from "./mapping";
import { isEmptyPush, type LocalState, mergeWithServer, type SyncBase } from "./merge";
import { enqueue, type QueueOp, retryDelayMs } from "./queue";
import { fetchReferralCount, fetchSnapshot, pushPlan, resetRemoteProgress, SyncError, updateProfile } from "./remote";

export type SyncStatus = "idle" | "syncing" | "offline" | "error";
export type FlushOutcome = "done" | "offline" | "error" | "skipped";

export interface SyncDeps {
  client: SupabaseClient | null;
  now: () => number;
  getUserId: () => string | null;
  getQueue: () => QueueOp[];
  setQueue: (queue: QueueOp[]) => void;
  getBase: () => SyncBase | null;
  setBase: (base: SyncBase | null) => void;
  getLocal: () => LocalState;
  /** Applique la progression fusionnée (et l'énergie lue sur le serveur). */
  applyMerged: (local: LocalState, serverEnergyUntil: number | null) => void;
  onProfile: (profile: ProfileRow) => void;
  onReferralCount: (count: number) => void;
  /** Résultat définitif d'un code saisi en invité / hors ligne. */
  onRedeemResult: (code: string, result: RedeemResult) => void;
  setStatus: (status: SyncStatus) => void;
  onSynced: (at: number) => void;
  isNetworkError: (error: unknown) => boolean;
  /** Minuteur (remplaçable dans les tests). */
  setTimer?: (fn: () => void, ms: number) => () => void;
  /** Regroupe les demandes rapprochées (ms). */
  debounceMs?: number;
  log?: (message: string, error?: unknown) => void;
}

export interface SyncEngine {
  /** Ajoute une opération (par défaut : synchro complète) et lance la file un peu plus tard. */
  request: (op?: QueueOp) => void;
  /** Lance la file (déjà remplie ailleurs) un peu plus tard. */
  kick: () => void;
  /** Vide la file maintenant. */
  flush: () => Promise<FlushOutcome>;
  dispose: () => void;
}

const defaultTimer = (fn: () => void, ms: number) => {
  const id = setTimeout(fn, ms);
  return () => clearTimeout(id);
};

export function createSyncEngine(deps: SyncDeps): SyncEngine {
  const setTimer = deps.setTimer ?? defaultTimer;
  const debounceMs = deps.debounceMs ?? 800;
  let running: Promise<FlushOutcome> | null = null;
  let currentOp: QueueOp | null = null;
  let syncAgain = false;
  let attempts = 0;
  let cancelDebounce: (() => void) | null = null;
  let cancelRetry: (() => void) | null = null;

  const isNetwork = (error: unknown) =>
    deps.isNetworkError(error) || (error instanceof SyncError && deps.isNetworkError(error.cause));

  async function runSync(client: SupabaseClient, userId: string) {
    const now = deps.now();
    const snapshot = await fetchSnapshot(client, userId, dayKey(new Date(now)));
    if (deps.getUserId() !== userId) return; // déconnecté pendant la lecture
    const result = mergeWithServer(deps.getLocal(), snapshot, deps.getBase(), { now });
    // Lecture -> fusion -> application : synchrone, aucune action de l'utilisateur ne peut s'intercaler.
    deps.applyMerged(result.local, toMs(snapshot.profile.energy_until));
    deps.onProfile(snapshot.profile);
    deps.setBase(result.pendingBase);
    if (!isEmptyPush(result.push)) await pushPlan(client, userId, result.push);
    if (deps.getUserId() !== userId) return;
    deps.setBase(result.base);
    deps.onReferralCount(await fetchReferralCount(client, userId));
    deps.onSynced(deps.now());
  }

  async function runOp(op: QueueOp, client: SupabaseClient, userId: string) {
    switch (op.type) {
      case "sync":
        return runSync(client, userId);
      case "profile":
        return updateProfile(client, userId, op.patch);
      case "resetRemote":
        await resetRemoteProgress(client, userId);
        deps.setBase(null);
        return;
      case "redeem": {
        const result = await createServerReferralService(client, deps.getUserId).redeem({
          code: op.code,
          ownCode: "",
          alreadyRedeemed: false,
        });
        if (!result.ok && result.error === "network") throw new SyncError("parrainage : hors ligne", new Error("Network request failed"));
        deps.onRedeemResult(op.code, result);
        return;
      }
    }
  }

  const removeOp = (op: QueueOp) => deps.setQueue(deps.getQueue().filter((q) => q !== op));

  function scheduleRetry() {
    cancelRetry?.();
    cancelRetry = setTimer(() => {
      cancelRetry = null;
      void flush();
    }, retryDelayMs(attempts));
    attempts += 1;
  }

  function flush(): Promise<FlushOutcome> {
    if (running) return running;
    cancelDebounce?.();
    cancelDebounce = null;
    running = (async (): Promise<FlushOutcome> => {
      const client = deps.client;
      const userId = deps.getUserId();
      if (!client || !userId || deps.getQueue().length === 0) return "skipped";
      deps.setStatus("syncing");
      let failed = false;
      for (;;) {
        const op = deps.getQueue()[0];
        if (!op || deps.getUserId() !== userId) break;
        currentOp = op;
        try {
          await runOp(op, client, userId);
          removeOp(op);
        } catch (error) {
          if (isNetwork(error)) {
            deps.setStatus("offline");
            scheduleRetry();
            return "offline";
          }
          // Refus du serveur (schéma absent, droits...) : on abandonne cette opération pour ne pas bloquer la file.
          deps.log?.(`Synchro : opération « ${op.type} » abandonnée`, error);
          removeOp(op);
          failed = true;
        } finally {
          currentOp = null;
        }
        if (op.type === "sync" && syncAgain) {
          syncAgain = false;
          deps.setQueue(enqueue(deps.getQueue(), { type: "sync" }));
        }
      }
      attempts = 0;
      cancelRetry?.();
      cancelRetry = null;
      deps.setStatus(failed ? "error" : "idle");
      return failed ? "error" : "done";
    })().finally(() => {
      running = null;
    });
    return running;
  }

  function kick() {
    if (!deps.client || !deps.getUserId()) return; // invité : la file attend un compte
    cancelDebounce?.();
    cancelDebounce = setTimer(() => {
      cancelDebounce = null;
      void flush();
    }, debounceMs);
  }

  function request(op: QueueOp = { type: "sync" }) {
    if (op.type === "sync" && currentOp?.type === "sync") syncAgain = true;
    deps.setQueue(enqueue(deps.getQueue(), op));
    kick();
  }

  return {
    request,
    kick,
    flush,
    dispose() {
      cancelDebounce?.();
      cancelRetry?.();
    },
  };
}
