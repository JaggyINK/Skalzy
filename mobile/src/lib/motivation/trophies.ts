// Trophées à paliers (bronze, argent, or ; diamant pour la série de 100 jours). Règles pures :
// un palier n'est débloqué qu'une fois, même si l'évaluation est relancée.
import type { IconName } from "../../icons/icons.generated";

export type TrophyMetric = "streak" | "xp" | "modules" | "perfectGames" | "perfectLessons" | "reviews" | "referrals";

export type TrophyMetrics = Record<TrophyMetric, number>;

export interface TrophyDef {
  id: string;
  metric: TrophyMetric;
  title: string;
  icon: IconName;
  /** Seuils croissants, un par palier. */
  tiers: readonly number[];
  /** « 7 jours de série », « 1 000 XP »... */
  describe: (threshold: number) => string;
}

export const TIER_NAMES = ["Bronze", "Argent", "Or", "Diamant"] as const;
export const TIER_MEDALS: readonly IconName[] = ["medal-bronze", "medal-silver", "medal-gold", "star"];
/** Couleurs des paliers (bronze, argent, or, diamant). */
export { TIER_COLORS } from "../../theme/themes";
/** Gemmes gagnées par palier débloqué. */
export const TIER_GEMS = [10, 25, 50, 100] as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;

export const TROPHIES: readonly TrophyDef[] = [
  { id: "streak", metric: "streak", title: "Flamme tenace", icon: "flame", tiers: [3, 7, 30, 100], describe: (n) => `Série de ${plural(n, "jour")}` },
  { id: "xp", metric: "xp", title: "Machine à XP", icon: "bolt", tiers: [100, 1000, 5000], describe: (n) => `${n.toLocaleString("fr-FR")} XP au total` },
  { id: "modules", metric: "modules", title: "Bâtisseur", icon: "blocks", tiers: [1, 5, 26], describe: (n) => (n >= 26 ? "Les 26 modules terminés" : plural(n, "module terminé", "modules terminés")) },
  { id: "perfect-games", metric: "perfectGames", title: "Joueur parfait", icon: "controller", tiers: [1, 5, 20], describe: (n) => plural(n, "mini-jeu parfait", "mini-jeux parfaits") },
  { id: "perfect-lessons", metric: "perfectLessons", title: "Sans faute", icon: "sparkles", tiers: [5, 25, 100], describe: (n) => plural(n, "leçon sans faute", "leçons sans faute") },
  { id: "reviews", metric: "reviews", title: "Mémoire d'éléphant", icon: "elephant", tiers: [1, 10, 50], describe: (n) => plural(n, "révision", "révisions") },
  { id: "referrals", metric: "referrals", title: "Ambassadeur", icon: "handshake", tiers: [1, 3, 10], describe: (n) => plural(n, "filleul inscrit", "filleuls inscrits") },
];

export interface TrophyUnlock {
  /** Nombre de paliers débloqués (1 = bronze). */
  tier: number;
  /** Moment du dernier palier débloqué (ms). */
  at: number;
}

export type TrophyUnlocks = Record<string, TrophyUnlock>;

export interface NewTrophy {
  id: string;
  /** Index du palier (0 = bronze). */
  tierIndex: number;
  gems: number;
}

/** Nombre de paliers atteints pour une valeur. */
export function tierReached(def: TrophyDef, value: number): number {
  return def.tiers.filter((threshold) => value >= threshold).length;
}

export function getTrophy(id: string): TrophyDef | undefined {
  return TROPHIES.find((t) => t.id === id);
}

/**
 * Compare les métriques aux paliers déjà débloqués : renvoie les nouveaux paliers (chacun une seule fois,
 * y compris quand plusieurs paliers sont franchis d'un coup) et les gemmes correspondantes.
 */
export function evaluateTrophies(
  unlocked: TrophyUnlocks,
  metrics: TrophyMetrics,
  now: number,
): { unlocked: TrophyUnlocks; fresh: NewTrophy[]; gems: number } {
  const fresh: NewTrophy[] = [];
  let next = unlocked;
  for (const def of TROPHIES) {
    const have = unlocked[def.id]?.tier ?? 0;
    const reached = tierReached(def, metrics[def.metric] ?? 0);
    if (reached <= have) continue;
    for (let i = have; i < reached; i++) fresh.push({ id: def.id, tierIndex: i, gems: TIER_GEMS[i] ?? 0 });
    next = { ...next, [def.id]: { tier: reached, at: now } };
  }
  return { unlocked: next, fresh, gems: fresh.reduce((sum, t) => sum + t.gems, 0) };
}

export interface TrophyView {
  def: TrophyDef;
  tier: number;
  value: number;
  /** Prochain seuil (null si tous les paliers sont débloqués). */
  next: number | null;
  /** Avancement vers le prochain palier (0 à 1). */
  ratio: number;
}

export function trophyViews(unlocked: TrophyUnlocks, metrics: TrophyMetrics): TrophyView[] {
  return TROPHIES.map((def) => {
    const tier = unlocked[def.id]?.tier ?? 0;
    const value = metrics[def.metric] ?? 0;
    const next = def.tiers[tier] ?? null;
    const prev = tier > 0 ? def.tiers[tier - 1] : 0;
    const ratio = next === null ? 1 : Math.max(0, Math.min(1, (value - prev) / (next - prev)));
    return { def, tier, value, next, ratio };
  });
}
