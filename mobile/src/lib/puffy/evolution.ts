// Évolutions de Puffy : 4 formes supérieures, débloquées par l'avancée dans tout le programme
// (part des leçons terminées sur l'ensemble des modules). Même calcul côté serveur (get_public_profile).

export type EvolutionStage = 0 | 1 | 2 | 3 | 4;

export interface Evolution {
  stage: EvolutionStage;
  name: string;
  /** Part du programme (leçons terminées / toutes les leçons) nécessaire. */
  threshold: number;
  /** Taille affichée par rapport au Puffy de départ : il grandit à chaque forme. */
  scale: number;
  description: string;
}

export const EVOLUTIONS: readonly Evolution[] = [
  { stage: 0, name: "Puffy", threshold: 0, scale: 1, description: "Ton compagnon, au tout début de l'aventure." },
  { stage: 1, name: "Puffy Vif", threshold: 0.15, scale: 1.06, description: "Plus grand, nageoires affinées, épines qui brillent." },
  { stage: 2, name: "Puffy Gardien", threshold: 0.4, scale: 1.12, description: "Crête, nageoires en ailes et écailles d'armure." },
  { stage: 3, name: "Puffy Titan", threshold: 0.7, scale: 1.18, description: "Grandes nageoires en cape et marques lumineuses." },
  { stage: 4, name: "Puffy Légende", threshold: 1, scale: 1.24, description: "La forme ultime : tout le programme terminé." },
];

/** Sans compte, Puffy s'arrête à la 1re évolution : la suite demande une progression sauvegardée. */
export const GUEST_MAX_STAGE: EvolutionStage = 1;

/** Forme atteinte pour `done` leçons terminées sur `total`. */
export function evolutionStage(done: number, total: number): EvolutionStage {
  if (total <= 0) return 0;
  const ratio = done / total;
  let stage: EvolutionStage = 0;
  for (const e of EVOLUTIONS) if (ratio >= e.threshold) stage = e.stage;
  return stage;
}

/** Prochaine forme et leçons qui manquent pour l'atteindre (null : forme ultime). */
export function nextEvolution(done: number, total: number): { evolution: Evolution; lessonsLeft: number } | null {
  const next = EVOLUTIONS[evolutionStage(done, total) + 1];
  if (!next) return null;
  return { evolution: next, lessonsLeft: Math.max(1, Math.ceil(next.threshold * total) - done) };
}
