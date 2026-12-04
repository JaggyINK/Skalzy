// Boutique à gemmes : gel de série, recharge de vies, tenues de Puffy. Règles pures.
import { spendGems } from "./gems";
import type { IconName } from "../../icons/icons.generated";

export const FREEZE_COST = 200;
export const MAX_FREEZES = 2;
export const HEARTS_REFILL_COST = 350;
export const HEARTS_REFILL_AMOUNT = 5;

export type OutfitId = "cap" | "glasses" | "scarf" | "crown";

export interface Outfit {
  id: OutfitId;
  name: string;
  icon: IconName;
  cost: number;
  description: string;
}

export const OUTFITS: readonly Outfit[] = [
  { id: "glasses", name: "Lunettes de star", icon: "sunglasses", cost: 250, description: "Pour les journées où tout brille." },
  { id: "cap", name: "Casquette", icon: "cap", cost: 300, description: "Le look du fondateur en mode terrain." },
  { id: "scarf", name: "Écharpe", icon: "scarf", cost: 350, description: "Bien au chaud pour les longues séries." },
  { id: "crown", name: "Couronne", icon: "crown", cost: 800, description: "Réservée aux rois et reines du e-commerce." },
];

export const isOutfitId = (value: unknown): value is OutfitId => OUTFITS.some((o) => o.id === value);

export function getOutfit(id: OutfitId): Outfit {
  return OUTFITS.find((o) => o.id === id) ?? OUTFITS[0];
}

/** `offline` / `server` : achat sur un compte, quand le serveur ne répond pas (rien n'est débité). */
export type ShopRefusal = "insufficient" | "max" | "pro" | "owned" | "unknown" | "offline" | "server";

export type ShopResult<T> = ({ ok: true } & T) | { ok: false; reason: ShopRefusal };

/** Gel de série : 200 gemmes, 2 en stock au maximum. */
export function buyFreeze(gems: number, freezes: number): ShopResult<{ gems: number; freezes: number }> {
  if (freezes >= MAX_FREEZES) return { ok: false, reason: "max" };
  const spent = spendGems(gems, FREEZE_COST);
  if (!spent.ok) return { ok: false, reason: "insufficient" };
  return { ok: true, gems: spent.balance, freezes: freezes + 1 };
}

/** Recharge de vies (+5) : 350 gemmes, version gratuite seulement (inutile avec Pro). */
export function buyHeartsRefill(gems: number, isPro: boolean): ShopResult<{ gems: number; hearts: number }> {
  if (isPro) return { ok: false, reason: "pro" };
  const spent = spendGems(gems, HEARTS_REFILL_COST);
  if (!spent.ok) return { ok: false, reason: "insufficient" };
  return { ok: true, gems: spent.balance, hearts: HEARTS_REFILL_AMOUNT };
}

/** Tenue de Puffy : achetée une fois, puis gratuite à porter. */
export function buyOutfit(gems: number, owned: readonly OutfitId[], id: OutfitId): ShopResult<{ gems: number; owned: OutfitId[] }> {
  if (!isOutfitId(id)) return { ok: false, reason: "unknown" };
  if (owned.includes(id)) return { ok: false, reason: "owned" };
  const spent = spendGems(gems, getOutfit(id).cost);
  if (!spent.ok) return { ok: false, reason: "insufficient" };
  return { ok: true, gems: spent.balance, owned: [...owned, id] };
}

export const SHOP_REFUSAL_TEXT: Record<ShopRefusal, string> = {
  insufficient: "Il te manque des gemmes. Termine des leçons et des quêtes pour en gagner !",
  max: `Tu as déjà ${MAX_FREEZES} gels en stock, c'est le maximum.`,
  pro: "Avec Skalzy Pro, tes vies sont déjà illimitées.",
  owned: "Puffy a déjà cette tenue.",
  unknown: "Cet article n'existe pas.",
  offline: "Pas de connexion. La boutique a besoin du réseau quand tu es connecté à ton compte. Rien n'a été débité.",
  server: "La boutique ne répond pas pour l'instant. Rien n'a été débité, réessaie dans un moment.",
};
