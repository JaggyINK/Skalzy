// Boutique à gemmes : gel de série, recharge de vies, skins de Puffy. Règles pures.
import { spendGems } from "./gems";

export const FREEZE_COST = 200;
export const MAX_FREEZES = 2;
export const HEARTS_REFILL_COST = 350;
export const HEARTS_REFILL_AMOUNT = 5;

/** Skins de Puffy (une image par thème, de face : `assets/mascot/outfits/puffy-<theme>-<id>.png`). */
export const OUTFIT_IDS = [
  "glasses",
  "cap",
  "scarf",
  "crown",
  "courier",
  "headset",
  "hardhat",
  "suit",
  "summer",
  "party",
  "witch",
  "santa",
  "hero",
  "astronaut",
  "boss",
  "diamond-crown",
] as const;

export type OutfitId = (typeof OUTFIT_IDS)[number];

export type OutfitCategoryId = "classiques" | "metiers" | "saisons" | "prestige";

export interface OutfitCategory {
  id: OutfitCategoryId;
  name: string;
  /** Skin dont l'image (dans le thème courant) sert d'icône à la catégorie. */
  cover: OutfitId;
  /** Fourchette de prix en gemmes (barème équilibré, vérifié par les tests). */
  range: readonly [number, number];
}

export const OUTFIT_CATEGORIES: readonly OutfitCategory[] = [
  { id: "classiques", name: "Classiques", cover: "glasses", range: [250, 800] },
  { id: "metiers", name: "Métiers", cover: "courier", range: [900, 1200] },
  { id: "saisons", name: "Saisons", cover: "santa", range: [1000, 1400] },
  { id: "prestige", name: "Prestige", cover: "diamond-crown", range: [2500, 4000] },
];

export interface Outfit {
  id: OutfitId;
  category: OutfitCategoryId;
  name: string;
  cost: number;
  description: string;
}

export const OUTFITS: readonly Outfit[] = [
  { id: "glasses", category: "classiques", name: "Lunettes de star", cost: 250, description: "Pour les journées où tout brille." },
  { id: "cap", category: "classiques", name: "Casquette", cost: 300, description: "Le look du fondateur en mode terrain." },
  { id: "scarf", category: "classiques", name: "Écharpe", cost: 350, description: "Bien au chaud pour les longues séries." },
  { id: "crown", category: "classiques", name: "Couronne", cost: 800, description: "Réservée aux rois et reines du e-commerce." },
  { id: "courier", category: "metiers", name: "Livreur", cost: 900, description: "Le colis part aujourd'hui, promis." },
  { id: "headset", category: "metiers", name: "Casque SAV", cost: 1000, description: "Le service client, avec le sourire." },
  { id: "hardhat", category: "metiers", name: "Chef de chantier", cost: 1100, description: "Ta boutique en construction, sous contrôle." },
  { id: "suit", category: "metiers", name: "Costume", cost: 1200, description: "Prêt à pitcher devant les investisseurs." },
  { id: "summer", category: "saisons", name: "Bouée d'été", cost: 1000, description: "Les soldes d'été, version plage." },
  { id: "party", category: "saisons", name: "Chapeau de fête", cost: 1100, description: "Pour fêter ta première vente." },
  { id: "witch", category: "saisons", name: "Chapeau de sorcière", cost: 1200, description: "Des promos qui effraient la concurrence." },
  { id: "santa", category: "saisons", name: "Bonnet de Noël", cost: 1400, description: "Du Black Friday au rush de Noël." },
  { id: "hero", category: "prestige", name: "Super-héros", cost: 2500, description: "Il sauve les paniers abandonnés." },
  { id: "astronaut", category: "prestige", name: "Astronaute", cost: 3000, description: "Ton chiffre d'affaires part en orbite." },
  { id: "boss", category: "prestige", name: "Le boss", cost: 3500, description: "Lunettes et chaîne en or : le patron, c'est toi." },
  { id: "diamond-crown", category: "prestige", name: "Diadème de diamants", cost: 4000, description: "Le sommet du classement, rien de moins." },
];

export const outfitsIn = (category: OutfitCategoryId): Outfit[] => OUTFITS.filter((o) => o.category === category);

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

/** Recharge de vies (remplit jusqu'à 5) : 350 gemmes, version gratuite seulement (inutile avec Pro). */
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
  insufficient: "Il te manque des gemmes. Gagne-en avec des leçons et des quêtes, ou prends un pack de gemmes.",
  max: `Tu as déjà ${MAX_FREEZES} gels en stock, c'est le maximum.`,
  pro: "Avec Skalzy Pro, tes vies sont déjà illimitées.",
  owned: "Puffy a déjà ce skin.",
  unknown: "Cet article n'existe pas.",
  offline: "Pas de connexion. La boutique a besoin du réseau quand tu es connecté à ton compte. Rien n'a été débité.",
  server: "La boutique ne répond pas pour l'instant. Rien n'a été débité, réessaie dans un moment.",
};
