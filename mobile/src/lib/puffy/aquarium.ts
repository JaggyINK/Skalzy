// Aquarium de Puffy (Profil) : poissons et décors achetés en gemmes. Style sobre et épuré.
// Mêmes identifiants et prix que price.aquarium.<id> (migration 0011).

export type AquariumKind = "fish" | "decor";

export interface AquariumItem {
  id: string;
  kind: AquariumKind;
  name: string;
  cost: number;
  /** Position dans le bac (fraction de la largeur / hauteur) et taille (fraction de la hauteur). */
  x: number;
  y: number;
  size: number;
  /** Devant Puffy (true) ou derrière. */
  front?: boolean;
}

export const AQUARIUM_ITEMS: readonly AquariumItem[] = [
  // Décors (posés au fond)
  { id: "pebbles", kind: "decor", name: "Galets lisses", cost: 120, x: 0.5, y: 0.93, size: 0.16, front: true },
  { id: "seagrass", kind: "decor", name: "Herbes ondulantes", cost: 180, x: 0.12, y: 0.78, size: 0.5 },
  { id: "driftwood", kind: "decor", name: "Bois flotté", cost: 250, x: 0.82, y: 0.86, size: 0.3 },
  { id: "shell", kind: "decor", name: "Coquillage nacré", cost: 200, x: 0.3, y: 0.9, size: 0.16, front: true },
  { id: "coral", kind: "decor", name: "Corail blanc", cost: 350, x: 0.92, y: 0.75, size: 0.42 },
  { id: "arch", kind: "decor", name: "Arche de pierre", cost: 450, x: 0.68, y: 0.8, size: 0.38 },
  // Poissons (nagent doucement d'un bord à l'autre)
  { id: "neon", kind: "fish", name: "Néon", cost: 150, x: 0.2, y: 0.25, size: 0.1 },
  { id: "guppy", kind: "fish", name: "Guppy", cost: 200, x: 0.75, y: 0.35, size: 0.12 },
  { id: "tetra", kind: "fish", name: "Tétra argenté", cost: 250, x: 0.35, y: 0.55, size: 0.11 },
  { id: "angelfish", kind: "fish", name: "Scalaire", cost: 400, x: 0.7, y: 0.2, size: 0.2 },
  { id: "betta", kind: "fish", name: "Combattant", cost: 500, x: 0.15, y: 0.45, size: 0.17 },
  { id: "seahorse", kind: "fish", name: "Hippocampe", cost: 650, x: 0.88, y: 0.45, size: 0.22 },
];

export const getAquariumItem = (id: string) => AQUARIUM_ITEMS.find((i) => i.id === id);
export const isAquariumId = (id: string) => AQUARIUM_ITEMS.some((i) => i.id === id);
