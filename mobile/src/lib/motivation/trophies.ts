// Trophées à 3 paliers (bronze facile, argent moyen, or difficile). Règles pures :
// un palier n'est débloqué qu'une fois, même si l'évaluation est relancée.
import type { IconName } from "../../icons/icons.generated";
import type { ParcoursId } from "../../types/content";

export type TrophyMetric =
  | "streak"
  | "xp"
  | "modules"
  | "perfectGames"
  | "perfectLessons"
  | "reviews"
  | "referrals"
  | "lessons"
  | "games"
  | "activeDays"
  | "studyMinutes"
  | "firstTry"
  | "perfectQuizzes"
  | "earlyLessons"
  | "lateLessons"
  | "weekendLessons"
  | "bestDayLessons"
  | "bestDayXp"
  | "modulesStarted"
  | "outfits"
  | "puffyFed"
  | "puffyFedStreak"
  | "puffyPets"
  | "puffyPlays"
  | "surpriseCorrect"
  | "surpriseAnswered"
  | `parcours:${ParcoursId}`;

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
/** Gemmes par palier (facile, moyen, difficile ; le 4e reste pour les anciens paliers Diamant). */
export const TIER_GEMS = [3, 8, 15, 15] as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString("fr-FR")} ${n > 1 ? many : one}`;

export const TROPHIES: readonly TrophyDef[] = [
  // 3 paliers chacun : facile, moyen, difficile. Modules, sans-faute, mini-jeux parfaits et filleuls : mêmes
  // seuils que la vérification serveur (claim_gems), à ne pas changer sans migration.
  { id: "streak", metric: "streak", title: "Flamme tenace", icon: "flame", tiers: [3, 30, 100], describe: (n) => `Série de ${plural(n, "jour")}` },
  { id: "xp", metric: "xp", title: "Machine à XP", icon: "bolt", tiers: [500, 5000, 20000], describe: (n) => `${n.toLocaleString("fr-FR")} XP au total` },
  { id: "modules", metric: "modules", title: "Bâtisseur", icon: "blocks", tiers: [1, 5, 26], describe: (n) => (n >= 26 ? "Les 26 modules terminés" : plural(n, "module terminé", "modules terminés")) },
  { id: "perfect-games", metric: "perfectGames", title: "Joueur parfait", icon: "controller", tiers: [1, 5, 20], describe: (n) => plural(n, "mini-jeu parfait", "mini-jeux parfaits") },
  { id: "perfect-lessons", metric: "perfectLessons", title: "Sans faute", icon: "sparkles", tiers: [5, 25, 100], describe: (n) => plural(n, "leçon sans faute", "leçons sans faute") },
  { id: "reviews", metric: "reviews", title: "Mémoire d'éléphant", icon: "elephant", tiers: [5, 50, 200], describe: (n) => plural(n, "révision", "révisions") },
  { id: "referrals", metric: "referrals", title: "Ambassadeur", icon: "handshake", tiers: [1, 3, 10], describe: (n) => plural(n, "filleul inscrit", "filleuls inscrits") },
  { id: "lessons", metric: "lessons", title: "Rat de bibliothèque", icon: "books", tiers: [10, 100, 231], describe: (n) => plural(n, "leçon terminée", "leçons terminées") },
  { id: "games", metric: "games", title: "Esprit joueur", icon: "puzzle", tiers: [5, 30, 78], describe: (n) => plural(n, "mini-jeu terminé", "mini-jeux terminés") },
  { id: "active-days", metric: "activeDays", title: "Fidèle au poste", icon: "calendar", tiers: [7, 60, 365], describe: (n) => plural(n, "jour d'apprentissage", "jours d'apprentissage") },
  { id: "study-time", metric: "studyMinutes", title: "Tête bien pleine", icon: "stopwatch", tiers: [60, 600, 3000], describe: (n) => `${plural(Math.round(n / 60), "heure")} d'apprentissage` },
  { id: "first-try", metric: "firstTry", title: "Œil de lynx", icon: "target", tiers: [100, 1000, 5000], describe: (n) => plural(n, "bonne réponse du premier coup", "bonnes réponses du premier coup") },
  { id: "perfect-quizzes", metric: "perfectQuizzes", title: "Major de promo", icon: "cap", tiers: [1, 8, 26], describe: (n) => plural(n, "quiz final à 100 %", "quiz finaux à 100 %") },
  { id: "early-bird", metric: "earlyLessons", title: "Lève-tôt", icon: "star", tiers: [1, 15, 60], describe: (n) => `${plural(n, "leçon")} avant 8 h` },
  { id: "night-owl", metric: "lateLessons", title: "Oiseau de nuit", icon: "moon", tiers: [1, 15, 60], describe: (n) => `${plural(n, "leçon")} après 22 h` },
  { id: "weekend", metric: "weekendLessons", title: "Week-end studieux", icon: "sunglasses", tiers: [5, 40, 150], describe: (n) => `${plural(n, "leçon")} le week-end` },
  { id: "marathon", metric: "bestDayLessons", title: "Marathonien", icon: "rocket", tiers: [3, 8, 20], describe: (n) => `${plural(n, "leçon")} en une journée` },
  { id: "sprint", metric: "bestDayXp", title: "Sprinteur", icon: "bolt", tiers: [50, 200, 500], describe: (n) => `${n.toLocaleString("fr-FR")} XP en une journée` },
  { id: "explorer", metric: "modulesStarted", title: "Explorateur", icon: "search", tiers: [3, 12, 26], describe: (n) => plural(n, "module commencé", "modules commencés") },
  { id: "outfits", metric: "outfits", title: "Puffy coquet", icon: "scarf", tiers: [1, 5, 20], describe: (n) => plural(n, "tenue", "tenues") },
  { id: "parcours-demarrer", metric: "parcours:demarrer", title: "Bien parti", icon: "rocket", tiers: [1, 2, 4], describe: (n) => `${plural(n, "module")} de « Démarrer »` },
  { id: "parcours-trouver", metric: "parcours:trouver", title: "Chercheur d'or", icon: "search", tiers: [1, 3, 5], describe: (n) => `${plural(n, "module")} de « Trouver son business »` },
  { id: "parcours-construire", metric: "parcours:construire", title: "Architecte", icon: "tools", tiers: [1, 3, 5], describe: (n) => `${plural(n, "module")} de « Construire »` },
  { id: "parcours-vendre", metric: "parcours:vendre", title: "Vendeur né", icon: "megaphone", tiers: [1, 4, 8], describe: (n) => `${plural(n, "module")} de « Vendre »` },
  { id: "parcours-ia", metric: "parcours:ia", title: "As de l'IA", icon: "sparkles", tiers: [1, 2, 4], describe: (n) => `${plural(n, "module")} de « IA & automatisation »` },
  // Compagnon Puffy (soins, jeux, questions surprises).
  { id: "puffy-fed", metric: "puffyFed", title: "Nourricier", icon: "heart", tiers: [3, 30, 150], describe: (n) => `Puffy nourri ${plural(n, "jour")}` },
  { id: "puffy-loyal", metric: "puffyFedStreak", title: "Ami fidèle", icon: "flame", tiers: [3, 14, 60], describe: (n) => `Puffy nourri ${plural(n, "jour")} d'affilée` },
  { id: "puffy-pets", metric: "puffyPets", title: "Câlin d'or", icon: "sparkles", tiers: [10, 100, 500], describe: (n) => plural(n, "câlin à Puffy", "câlins à Puffy") },
  { id: "puffy-play", metric: "puffyPlays", title: "Compagnon de jeu", icon: "controller", tiers: [5, 50, 200], describe: (n) => plural(n, "partie avec Puffy", "parties avec Puffy") },
  { id: "surprise-correct", metric: "surpriseCorrect", title: "Réflexe", icon: "lightbulb", tiers: [1, 20, 100], describe: (n) => plural(n, "question surprise réussie", "questions surprises réussies") },
  { id: "surprise-answered", metric: "surpriseAnswered", title: "Toujours prêt", icon: "target", tiers: [3, 50, 250], describe: (n) => plural(n, "question surprise", "questions surprises") },
];

/** Nombre total de paliers (affiché dans le Profil et la page Trophées). */
export const TROPHY_TIER_COUNT = TROPHIES.reduce((sum, t) => sum + t.tiers.length, 0);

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
    // Un ancien palier Diamant (4 paliers avant décembre 2026) compte comme le dernier palier actuel.
    const tier = Math.min(unlocked[def.id]?.tier ?? 0, def.tiers.length);
    const value = metrics[def.metric] ?? 0;
    const next = def.tiers[tier] ?? null;
    const prev = tier > 0 ? def.tiers[tier - 1] : 0;
    const ratio = next === null ? 1 : Math.max(0, Math.min(1, (value - prev) / (next - prev)));
    return { def, tier, value, next, ratio };
  });
}
