// Moteur de synchro : vide la file d'attente vers Supabase, dans l'ordre, et réessaie plus tard
// en cas de coupure réseau. Toutes les dépendances sont injectées (stores, client, horloge) :
// voir sync/index.ts pour le branchement réel et __tests__/sync.test.ts pour les mocks.
import type { SupabaseClient } from "@supabase/supabase-js";

import { dayKey } from "../../lib/gamification";
import { type ClaimResponse, type GemClaim, parseClaimResponse } from "../../lib/motivation/claims";
import { createServerReferralService, type RedeemResult } from "../referrals";
import type { ProfileRow } from "../supabase/types";
import { toMs } from "./mapping";
import { isEmptyPush, type LocalState, mergeWithServer, type SyncBase } from "./merge";
import {
  fetchMotivation,
  hasServerGems,
  isEmptyMotivationPush,
  type LocalMotivation,
  type MotivationBase,
  type MotivationMerge,
  mergeMotivation,
  pushMotivation,
} from "./motivation";
import { enqueue, pendingClaimGems, type QueueOp, retryDelayMs } from "./queue";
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
  /** Applique la progression fusionnée (et la fin des vies illimitées lue sur le serveur). */
  applyMerged: (local: LocalState, serverEnergyUntil: number | null) => void;
  onProfile: (profile: ProfileRow) => void;
  onReferralCount: (count: number) => void;
  /** Résultat définitif d'un code saisi en invité / hors ligne. */
  onRedeemResult: (code: string, result: RedeemResult) => void;
  setStatus: (status: SyncStatus) => void;
  onSynced: (at: number) => void;
  isNetworkError: (error: unknown) => boolean;
  /**
   * Données de motivation côté serveur (migration 0002). Absent, ou serveur sans la migration :
   * gemmes, gels et tenues restent locaux.
   */
  motivation?: {
    get: () => LocalMotivation;
    apply: (merged: MotivationMerge) => void;
    /** Poissons et décors achetés sur le compte (ajoutés à ceux de l'appareil). */
    applyAquarium?: (ids: string[]) => void;
    getBase: () => MotivationBase | null;
    setBase: (base: MotivationBase | null) => void;
  };
  /** Réponse de claim_gems (null : réclamation abandonnée, refus du serveur). La file contient encore la réclamation. */
  onClaimResult?: (claim: GemClaim, response: ClaimResponse | null) => void;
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
  /** Ajoute des gains à réclamer (après une synchro) et lance la file. */
  claim: (claims: readonly GemClaim[]) => void;
  /** Réponse du serveur pour une réclamation de la file (null si abandonnée ou inconnue). */
  awaitClaim: (id: string) => Promise<ClaimResponse | null>;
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
  const waiters = new Map<string, ((response: ClaimResponse | null) => void)[]>();

  const settleClaim = (id: string, response: ClaimResponse | null) => {
    const list = waiters.get(id);
    waiters.delete(id);
    list?.forEach((resolve) => resolve(response));
  };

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
    if (deps.motivation && hasServerGems(snapshot.stats)) {
      const today = dayKey(new Date(now));
      const remote = await fetchMotivation(client, userId, snapshot.stats, today);
      if (deps.getUserId() !== userId) return;
      const merged = mergeMotivation(deps.motivation.get(), remote, deps.motivation.getBase(), {
        today,
        pendingGems: pendingClaimGems(deps.getQueue()),
      });
      deps.motivation.apply(merged);
      deps.motivation.applyAquarium?.(remote.aquarium ?? []);
      if (!isEmptyMotivationPush(merged.push)) await pushMotivation(client, userId, merged.push);
      deps.motivation.setBase(merged.base);
    }
    deps.onReferralCount(await fetchReferralCount(client, userId));
    deps.onSynced(deps.now());
  }

  async function requestClaim(client: SupabaseClient, claim: GemClaim): Promise<ClaimResponse | null> {
    const { data, error } = await client.rpc("claim_gems", { source: claim.source, ref: claim.ref });
    if (error) throw new SyncError("gemmes : échec", error);
    return parseClaimResponse(data);
  }

  async function runClaim(claim: GemClaim, client: SupabaseClient, userId: string) {
    let response: ClaimResponse | null;
    try {
      response = await requestClaim(client, claim);
      if (response?.status === "non_merite") {
        // La leçon (ou le jeu, le quiz) n'était pas encore sur le serveur : synchro, puis un seul nouvel essai.
        await runSync(client, userId);
        if (deps.getUserId() !== userId) return;
        response = await requestClaim(client, claim);
      }
    } catch (error) {
      if (isNetwork(error)) throw error; // la réclamation reste dans la file, avec la même référence
      deps.log?.("Gemmes : réclamation abandonnée", error);
      response = null;
    }
    deps.onClaimResult?.(claim, response);
    settleClaim(claim.id, response);
  }

  async function runOp(op: QueueOp, client: SupabaseClient, userId: string) {
    switch (op.type) {
      case "claim":
        return runClaim(op.claim, client, userId);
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

  function claim(claims: readonly GemClaim[]) {
    if (claims.length === 0) return;
    let queue = deps.getQueue();
    for (const c of claims) queue = enqueue(queue, { type: "claim", claim: c }, { syncRunning: currentOp?.type === "sync" });
    deps.setQueue(queue);
    kick();
  }

  function awaitClaim(id: string): Promise<ClaimResponse | null> {
    if (!deps.getQueue().some((q) => q.type === "claim" && q.claim.id === id)) return Promise.resolve(null);
    return new Promise((resolve) => waiters.set(id, [...(waiters.get(id) ?? []), resolve]));
  }

  return {
    request,
    kick,
    flush,
    claim,
    awaitClaim,
    dispose() {
      cancelDebounce?.();
      cancelRetry?.();
    },
  };
}
