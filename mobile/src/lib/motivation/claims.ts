// Gemmes côté serveur (migration 0002) : gains réclamés par claim_gems(source, ref), achats par spend_gems(item).
// Règles pures, sans Supabase. Sur un compte, le solde affiché = solde renvoyé par le serveur + gains encore
// en attente dans la file (affichage optimiste, corrigé à chaque réponse). En invité, rien ne change (gems.ts).
import { isOutfitId, type OutfitId, type ShopRefusal } from "./shop";
import { TIER_GEMS, type NewTrophy } from "./trophies";
import { SURPRISE_GEMS } from "../puffy/care";

export type GemsMode = "local" | "server";

export type ClaimSource = "lesson" | "perfect_lesson" | "game" | "quiz_first" | "quest" | "chest" | "trophy" | "surprise";

/** Barème du serveur (table game_config). Sert seulement à l'affichage optimiste. */
export const SERVER_GEMS = {
  lesson: 2,
  perfect_lesson: 2,
  game: 2,
  quiz_first: 10,
  /** Coffre : montant fixe côté serveur (le montant affiché est celui renvoyé par la RPC). */
  chest: 10,
} as const;

export interface GemClaim {
  /** Clé de déduplication dans la file : `source|ref` (idempotence serveur sur le même couple). */
  id: string;
  source: ClaimSource;
  ref: string;
  /** Montant optimiste affiché en attendant la réponse. */
  amount: number;
}

const claim = (source: ClaimSource, ref: string, amount: number): GemClaim => ({ id: `${source}|${ref}`, source, ref, amount });

/** Identifiant de tentative (leçon ou mini-jeu rejoué) : généré une fois, gardé dans la file hors ligne. */
export function newAttemptId(random: () => number = Math.random): string {
  const hex = (n: number) =>
    Array.from({ length: n }, () =>
      Math.floor(random() * 16)
        .toString(16)
        .slice(-1),
    ).join("");
  const variant = "89ab"[Math.floor(random() * 4) % 4];
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${variant}${hex(3)}-${hex(12)}`;
}

/** Référence d'une leçon ou d'un jeu : l'id seul la 1re fois, `id@tentative` quand on rejoue. */
const attemptRef = (id: string, attempt: string | null) => (attempt ? `${id}@${attempt}` : id);

export function lessonClaims(lessonId: string, mistakes: number, attempt: string | null): GemClaim[] {
  const ref = attemptRef(lessonId, attempt);
  const out = [claim("lesson", ref, SERVER_GEMS.lesson)];
  if (mistakes === 0) out.push(claim("perfect_lesson", ref, SERVER_GEMS.perfect_lesson));
  return out;
}

export function gameClaims(gameId: string, attempt: string | null): GemClaim[] {
  return [claim("game", attemptRef(gameId, attempt), SERVER_GEMS.game)];
}

/** Quiz final : seulement la 1re réussite (le serveur n'a pas de gain pour les suivantes). */
export function quizClaims(moduleId: string, firstPass: boolean): GemClaim[] {
  return firstPass ? [claim("quiz_first", moduleId, SERVER_GEMS.quiz_first)] : [];
}

export function questClaims(day: string, quests: readonly { id: string; reward: number }[]): GemClaim[] {
  return quests.map((q) => claim("quest", `${day}:${q.id}`, q.reward));
}

/** Question surprise de Puffy réussie : `<jour>:<1|2>` (2 par jour au plus, migration 0011). */
export function surpriseClaim(day: string, index: number): GemClaim {
  return claim("surprise", `${day}:${index}`, SURPRISE_GEMS);
}

export function chestClaim(day: string): GemClaim {
  return claim("chest", day, SERVER_GEMS.chest);
}

/** Trophées : `<id>:<palier 1-4>`. */
export function trophyClaims(fresh: readonly NewTrophy[]): GemClaim[] {
  return fresh.map((t) => claim("trophy", `${t.id}:${t.tierIndex + 1}`, TIER_GEMS[t.tierIndex] ?? 0));
}

export const claimsTotal = (claims: readonly { amount: number }[]): number => claims.reduce((n, c) => n + Math.max(0, c.amount), 0);

// ---------------------------------------------------------------------------
// Réponses du serveur
// ---------------------------------------------------------------------------

export type ClaimStatus = "ok" | "deja_reclame" | "plafond" | "non_merite" | "ref_invalide" | "hors_delai" | "source_inconnue";

export interface ClaimResponse {
  status: ClaimStatus;
  /** Gemmes créditées (0 sauf `ok`). */
  amount: number;
  /** Solde serveur après la réclamation (null si la réponse ne le donne pas). */
  gems: number | null;
}

const CLAIM_STATUSES: readonly ClaimStatus[] = ["ok", "deja_reclame", "plafond", "non_merite", "ref_invalide", "hors_delai", "source_inconnue"];

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : null);

export function parseClaimResponse(data: unknown): ClaimResponse | null {
  if (!data || typeof data !== "object") return null;
  const raw = data as Record<string, unknown>;
  const status = CLAIM_STATUSES.find((s) => s === raw.status);
  if (!status) return null;
  return { status, amount: Math.max(0, num(raw.amount) ?? 0), gems: num(raw.gems) };
}

/** Solde affiché : solde serveur + gains encore en attente d'envoi. */
export function reconcileGems(serverBalance: number, pendingAmount: number): number {
  const server = Number.isFinite(serverBalance) ? Math.max(0, Math.floor(serverBalance)) : 0;
  return server + Math.max(0, Math.floor(pendingAmount));
}

// ---------------------------------------------------------------------------
// Boutique
// ---------------------------------------------------------------------------

export type SpendItem = "streak_freeze" | "hearts_refill" | "streak_repair" | "puffy_food" | `outfit:${OutfitId}` | `aquarium:${string}`;

export type SpendStatus = "ok" | "insuffisant" | "max" | "deja_possede" | "pro" | "inconnu";

export interface SpendResponse {
  status: SpendStatus;
  price: number | null;
  gems: number | null;
  streakFreezes: number | null;
  lives: number | null;
  outfit: OutfitId | null;
}

const SPEND_STATUSES: readonly SpendStatus[] = ["ok", "insuffisant", "max", "deja_possede", "pro", "inconnu"];

export function parseSpendResponse(data: unknown): SpendResponse | null {
  if (!data || typeof data !== "object") return null;
  const raw = data as Record<string, unknown>;
  const status = SPEND_STATUSES.find((s) => s === raw.status);
  if (!status) return null;
  return {
    status,
    price: num(raw.price),
    gems: num(raw.gems),
    streakFreezes: num(raw.streak_freezes),
    lives: num(raw.lives),
    outfit: isOutfitId(raw.outfit) ? raw.outfit : null,
  };
}

/** Refus du serveur -> raison affichable (SHOP_REFUSAL_TEXT). */
export const SPEND_REFUSAL: Record<Exclude<SpendStatus, "ok">, ShopRefusal> = {
  insuffisant: "insufficient",
  max: "max",
  deja_possede: "owned",
  pro: "pro",
  inconnu: "unknown",
};

/** Coffre : montant à afficher (celui renvoyé par claim_gems) et petite explication si rien n'est crédité. */
export function chestOutcome(response: ClaimResponse | null, optimistic: number): { amount: number; note: string | null } {
  if (!response) return { amount: optimistic, note: "Ils arrivent dès que tu retrouves du réseau." };
  switch (response.status) {
    case "ok":
      return { amount: response.amount, note: null };
    case "deja_reclame":
      return { amount: 0, note: "Ce coffre a déjà été ouvert sur un autre appareil." };
    case "plafond":
      return { amount: 0, note: "Tu as atteint le plafond de gemmes du jour. Reviens demain !" };
    default:
      return { amount: 0, note: "Le coffre n'a pas pu être validé. Puffy réessaiera demain." };
  }
}
