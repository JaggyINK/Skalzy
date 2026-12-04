// Parcours recommandé selon le niveau déclaré (onboarding, onglet Modules, Profil). Logique pure, testée
// dans src/__tests__/levelPath.test.ts. Les ids viennent de content/curriculum.json : un id inconnu fait
// échouer le test, pour qu'un renommage de module ne casse pas la recommandation en silence.
import type { IconName } from "../icons/icons.generated";
import type { ParcoursId } from "../types/content";

export type Level = "debutant" | "bases" | "boutique" | "avance";

export const LEVELS: readonly { id: Level; icon: IconName; label: string; description: string }[] = [
  { id: "debutant", icon: "lightbulb", label: "Je pars de zéro", description: "On avance pas à pas, depuis le tout début." },
  { id: "bases", icon: "books", label: "J'ai quelques bases", description: "Tu connais le principe : on va droit à l'essentiel." },
  { id: "boutique", icon: "shop-bag", label: "J'ai déjà une boutique", description: "On muscle ton marketing, ta pub et ton usage de l'IA." },
  { id: "avance", icon: "rocket", label: "Je veux passer à l'échelle", description: "Pub payante, IA et automatisation en priorité." },
];

export function isLevel(value: unknown): value is Level {
  return LEVELS.some((l) => l.id === value);
}

export function levelLabel(level: Level): string {
  return LEVELS.find((l) => l.id === level)?.label ?? "";
}

/** Le strict nécessaire d'un module pour construire le parcours (curriculum.json ou modules chargés). */
export interface PathModule {
  id: string;
  order: number;
  parcours: ParcoursId;
}

export interface PathEntry {
  moduleId: string;
  parcours: ParcoursId;
  /** Facultatif pour ce niveau : « tu connais peut-être déjà ». */
  optional: boolean;
  /** Rang dans le parcours recommandé (1, 2…) ; null pour un module facultatif. */
  rank: number | null;
}

// --- Règles par niveau --------------------------------------------------------------------------

/**
 * « J'ai quelques bases » : seuls les tout premiers fondamentaux deviennent facultatifs.
 * - m01-bienvenue : ce qu'est le e-commerce, ses modèles et ses mythes, déjà connus avec des bases ;
 * - m02-prerequis : état d'esprit, organisation, matériel, statut : le b.a.-ba avant de se lancer.
 * m03-budget (marges, CAC, seuil de rentabilité) et m04-outils-indispensables (stack d'outils) restent
 * recommandés : ce sont des calculs et des outils qu'on maîtrise rarement en ayant « quelques bases ».
 */
const BASES_OPTIONAL: readonly string[] = ["m01-bienvenue", "m02-prerequis"];

/**
 * « J'ai déjà une boutique » : la boutique existe, donc la création et les bases sont facultatives
 * (Démarrer m01-m04, Trouver son business m05-m09, Construire m10-m13 : niche, sourcing, site, domaine,
 * app, paiements). La recommandation commence par Vendre (marketing, pub, plateformes TikTok / Meta /
 * YouTube, marque perso), puis l'IA et l'automatisation, et finit par m14-gestion-boutique : KPI, panier
 * moyen et fidélisation, utiles à une boutique qui tourne déjà (ce n'est pas un module de création).
 */
const BOUTIQUE_RECOMMENDED: readonly string[] = [
  "m15-bases-marketing",
  "m16-marketing-digital",
  "m17-marketing-organique",
  "m18-marketing-ads",
  "m19-tiktok",
  "m20-meta-ads",
  "m21-youtube",
  "m22-personal-branding",
  "m23-outils-ia",
  "m24-contenu-anime-ugc-ia",
  "m25-agents-ia",
  "m26-automatisation",
  "m14-gestion-boutique",
];

/**
 * « Je veux passer à l'échelle » : priorité à la pub payante puis à l'IA.
 * - m20-meta-ads puis m19-tiktok : les deux régies où l'on scale (Advantage+, Spark Ads, tests et scaling) ;
 * - m24-contenu-anime-ugc-ia juste après : la créa est le levier n°1 d'une pub, et l'UGC IA en produit en volume ;
 * - m23-outils-ia, m25-agents-ia, m26-automatisation : déléguer et automatiser pour tenir la croissance.
 * Tout le reste est facultatif, y compris m18-marketing-ads (fondamentaux de la pub, déjà acquis à ce stade).
 */
const AVANCE_RECOMMENDED: readonly string[] = [
  "m20-meta-ads",
  "m19-tiktok",
  "m24-contenu-anime-ugc-ia",
  "m23-outils-ia",
  "m25-agents-ia",
  "m26-automatisation",
];

/** Tous les ids cités par les règles (vérifiés par les tests contre curriculum.json). */
export const LEVEL_RULE_IDS: readonly string[] = [...BASES_OPTIONAL, ...BOUTIQUE_RECOMMENDED, ...AVANCE_RECOMMENDED];

/**
 * Parcours complet pour un niveau : tous les modules, d'abord les recommandés dans l'ordre conseillé,
 * puis les facultatifs dans l'ordre du programme. Les ids inconnus des règles sont ignorés.
 */
export function levelPath(level: Level, modules: readonly PathModule[]): PathEntry[] {
  const byProgram = modules.slice().sort((a, b) => a.order - b.order);

  if (level === "debutant" || level === "bases") {
    // « Je pars de zéro » : tout le programme dans l'ordre, rien de facultatif.
    // « J'ai quelques bases » : même ordre, les tout premiers fondamentaux restent à leur place mais facultatifs.
    const optional = level === "bases" ? BASES_OPTIONAL : [];
    let rank = 0;
    return byProgram.map((m) => {
      const isOptional = optional.includes(m.id);
      return { moduleId: m.id, parcours: m.parcours, optional: isOptional, rank: isOptional ? null : ++rank };
    });
  }

  // « Boutique » et « avancé » : les recommandés d'abord, dans l'ordre conseillé, puis le reste (facultatif).
  const known = new Map(byProgram.map((m) => [m.id, m]));
  const ids = level === "boutique" ? BOUTIQUE_RECOMMENDED : AVANCE_RECOMMENDED;
  const recommended = ids.map((id) => known.get(id)).filter((m): m is PathModule => m !== undefined);
  const recommendedIds = new Set(recommended.map((m) => m.id));
  return [
    ...recommended.map((m, i) => ({ moduleId: m.id, parcours: m.parcours, optional: false, rank: i + 1 })),
    ...byProgram
      .filter((m) => !recommendedIds.has(m.id))
      .map((m) => ({ moduleId: m.id, parcours: m.parcours, optional: true, rank: null })),
  ];
}

export interface PathGroup {
  parcours: ParcoursId;
  entries: PathEntry[];
}

/**
 * Regroupe le parcours par grande étape (parcours du programme). Les étapes suivent l'ordre du parcours
 * recommandé (première apparition d'un module recommandé) ; les étapes entièrement facultatives viennent
 * ensuite, dans l'ordre du programme. Dans une étape, les modules gardent l'ordre du parcours.
 */
export function groupByParcours(path: readonly PathEntry[], parcoursOrder: readonly ParcoursId[]): PathGroup[] {
  const groups = new Map<ParcoursId, PathEntry[]>();
  for (const entry of path) {
    const list = groups.get(entry.parcours) ?? [];
    list.push(entry);
    groups.set(entry.parcours, list);
  }
  const firstRank = (id: ParcoursId) => {
    const ranks = (groups.get(id) ?? []).map((e) => e.rank).filter((r): r is number => r !== null);
    return ranks.length ? Math.min(...ranks) : Number.POSITIVE_INFINITY;
  };
  return parcoursOrder
    .filter((id) => groups.has(id))
    .map((id, programIndex) => ({ id, programIndex, first: firstRank(id) }))
    .sort((a, b) => a.first - b.first || a.programIndex - b.programIndex)
    .map(({ id }) => ({ parcours: id, entries: groups.get(id) ?? [] }));
}

// --- Progression dans le parcours ---------------------------------------------------------------

export interface ModuleProgressInfo {
  /** Toutes les leçons faites (même règle que l'accueil : progression.allLessonsDone). */
  done: boolean;
  /** Démarré (une place gratuite consommée ou une leçon commencée) et pas fini. */
  started: boolean;
}

/**
 * Module mis en avant « Recommandé pour toi » : le premier module recommandé pas fini, dans l'ordre du
 * parcours du niveau (qu'il soit commencé ou non), sinon le premier facultatif pas fini. Null si tout
 * est terminé. Un module commencé hors de cet ordre (ex. TikTok ouvert depuis Explorer) ne prend pas la
 * place de la recommandation : il reste visible « en cours » dans la liste et sur l'accueil.
 */
export function recommendedNext(path: readonly PathEntry[], info: (moduleId: string) => ModuleProgressInfo): string | null {
  const next = path.find((e) => !e.optional && !info(e.moduleId).done) ?? path.find((e) => !info(e.moduleId).done);
  return next?.moduleId ?? null;
}

export type ModuleCardState = "done" | "locked" | "inProgress" | "now" | "optional" | "todo";

/** État affiché sur la carte d'un module (par ordre de priorité). */
export function moduleCardState(
  entry: PathEntry,
  info: ModuleProgressInfo,
  opts: { locked: boolean; recommendedId: string | null },
): ModuleCardState {
  if (info.done) return "done";
  if (opts.locked) return "locked";
  if (info.started) return "inProgress";
  if (entry.moduleId === opts.recommendedId) return "now";
  return entry.optional ? "optional" : "todo";
}

/** Une leçon dure 3 à 5 minutes (cahier des charges) : on compte 4 minutes, arrondi aux 5 minutes. */
export const MINUTES_PER_LESSON = 4;

export function estimatedMinutes(lessonCount: number): number {
  return Math.max(5, Math.round((lessonCount * MINUTES_PER_LESSON) / 5) * 5);
}

/** « ≈ 35 min », « ≈ 1 h », « ≈ 1 h 10 ». */
export function formatDuration(minutes: number): string {
  if (minutes < 60) return `≈ ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `≈ ${h} h` : `≈ ${h} h ${String(m).padStart(2, "0")}`;
}
