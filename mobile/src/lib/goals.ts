// Thèmes et objectifs (onglet Explorer) : des parcours transversaux, chacun une sélection ordonnée de leçons
// prises dans plusieurs modules. Les leçons ont été choisies d'après leur contenu (titre, résumé, cartes).
import type { IconName } from "../icons/icons.generated";
import type { Palette } from "../theme/themes";
import type { Lesson, Module } from "../types/content";
import { getLesson, getModule, MODULES } from "./content";

/** Couleur d'accent : une couleur de la palette du thème courant (s'adapte au clair / sombre). */
export type GoalAccent = keyof Pick<Palette, "accent" | "xp" | "gem" | "success" | "heart" | "streak" | "freeze">;

export interface GoalLessonRef {
  moduleId: string;
  lessonId: string;
}

export interface Goal {
  id: string;
  title: string;
  /** Une phrase, affichée sur la carte. */
  subtitle: string;
  /** Deux à trois phrases : ce que l'objectif permet d'accomplir (en-tête de l'écran). */
  intro: string;
  icon: IconName;
  accent: GoalAccent;
  /** Leçons dans l'ordre conseillé. */
  lessons: readonly GoalLessonRef[];
}

/** « m05-l01 » -> { moduleId: "m05-choisir-sa-niche", lessonId: "m05-l01" } (le module est déduit du préfixe). */
const ref = (lessonId: string): GoalLessonRef => {
  const prefix = `${lessonId.split("-")[0]}-`;
  return { moduleId: MODULES.find((m) => m.id.startsWith(prefix))?.id ?? prefix, lessonId };
};

export const GOALS: readonly Goal[] = [
  {
    id: "produit-qui-se-vend",
    title: "Trouver un produit qui se vend",
    subtitle: "Repère une demande réelle avant d'acheter du stock.",
    intro:
      "Tu pars d'une niche et d'un vrai problème, puis tu vérifies que les gens cherchent déjà une solution. Tu espionnes les pubs des concurrents, tu évites les modes qui s'éteignent et tu tiens un échantillon en main avant de commander.",
    icon: "search",
    accent: "xp",
    lessons: ["m05-l01", "m06-l02", "m04-l07", "m05-l05", "m07-l05", "m07-l08", "m09-l04"].map(ref),
  },
  {
    id: "creer-ma-boutique",
    title: "Créer ma boutique",
    subtitle: "De la plateforme au paiement, une boutique prête à vendre.",
    intro:
      "Tu choisis ta plateforme et ton nom de domaine, puis tu construis le chemin de l'acheteur : pages, fiches produit, photos. Tu branches le paiement, tu ajoutes les pages légales et tu vérifies que tout est parfait sur mobile.",
    icon: "shop-bag",
    accent: "accent",
    lessons: ["m10-l02", "m11-l02", "m10-l03", "m10-l05", "m10-l06", "m13-l02", "m10-l07", "m10-l08"].map(ref),
  },
  {
    id: "prix-et-marge",
    title: "Fixer mes prix et ma marge",
    subtitle: "Un prix qui couvre tous tes coûts et laisse un vrai bénéfice.",
    intro:
      "Tu apprends la différence entre chiffre d'affaires et bénéfice, puis tu traques chaque coût : frais cachés, commissions de paiement, douane. Tu fixes ton prix, tu te positionnes face aux concurrents et tu calcules combien de ventes il faut pour être rentable.",
    icon: "chart",
    accent: "success",
    lessons: ["m02-l08", "m03-l04", "m03-l07", "m13-l03", "m09-l08", "m03-l06", "m07-l07", "m03-l05"].map(ref),
  },
  {
    id: "premiere-pub",
    title: "Lancer ma première pub",
    subtitle: "Une campagne Meta propre, avec un budget de test maîtrisé.",
    intro:
      "Tu sais quand la pub vaut le coup et combien mettre pour tester. Tu installes la mesure, tu structures ta campagne avec le bon objectif et une bonne créa, puis tu lis tes chiffres pour décider sans brûler ton budget.",
    icon: "megaphone",
    accent: "gem",
    lessons: ["m18-l01", "m03-l08", "m20-l02", "m20-l03", "m20-l04", "m20-l07", "m20-l08", "m18-l10"].map(ref),
  },
  {
    id: "percer-sur-tiktok",
    title: "Percer sur TikTok",
    subtitle: "Des vidéos qui accrochent, publiées avec régularité.",
    intro:
      "Tu comprends ce que l'algorithme récompense et tu prépares un profil qui convertit. Tu écris des hooks, tu choisis tes formats, tu montes tes vidéos, tu tiens un rythme, puis tu boostes celles qui marchent déjà.",
    icon: "rocket",
    accent: "streak",
    lessons: ["m19-l01", "m19-l02", "m19-l03", "m19-l04", "m19-l05", "m17-l06", "m19-l06", "m19-l10"].map(ref),
  },
  {
    id: "contenu-sans-me-montrer",
    title: "Créer du contenu sans me montrer",
    subtitle: "Mains, coulisses, voix off, avatars : sans passer face caméra.",
    intro:
      "Pas besoin de montrer ton visage pour vendre. Tu filmes tes mains et tes coulisses, tu ajoutes une voix off ou un avatar IA, tu animes tes photos produit et du texte, en restant transparent sur ce qui est généré.",
    icon: "sunglasses",
    accent: "heart",
    lessons: ["m24-l01", "m24-l02", "m19-l04", "m24-l04", "m24-l05", "m24-l06", "m24-l08"].map(ref),
  },
  {
    id: "dans-les-regles",
    title: "Me lancer dans les règles",
    subtitle: "Statut, TVA, CGV, factures : vendre sans mauvaise surprise.",
    intro:
      "Tu choisis ton statut, tu obtiens ton SIRET et tu comprends la TVA. Tu sépares tes comptes, tu rédiges tes CGV et tes mentions légales, puis tu factures, tu rembourses et tu vends des produits conformes.",
    icon: "badge",
    accent: "freeze",
    lessons: ["m02-l04", "m02-l05", "m02-l07", "m02-l06", "m13-l08", "m13-l07", "m09-l09"].map(ref),
  },
  {
    id: "temps-avec-ia",
    title: "Gagner du temps avec l'IA",
    subtitle: "Délègue l'écriture, la veille et les tâches répétitives.",
    intro:
      "Tu choisis ton assistant, tu écris des prompts clairs et tu lui fais rédiger fiches, e-mails et scripts. Tu repères les tâches à confier à un agent, tu automatises tes scénarios et tu gardes la main sur les erreurs de l'IA.",
    icon: "sparkles",
    accent: "accent",
    lessons: ["m04-l06", "m23-l03", "m23-l05", "m25-l02", "m26-l02", "m26-l08", "m23-l09"].map(ref),
  },
  {
    id: "fideliser",
    title: "Fidéliser mes clients",
    subtitle: "Faire revenir ceux qui ont déjà acheté.",
    intro:
      "Un client qui revient coûte bien moins cher qu'un nouveau. Tu soignes ton service client et tes avis, tu fais revenir avec des e-mails automatiques, tu augmentes le panier moyen et tu crées une communauté qui te recommande.",
    icon: "heart",
    accent: "heart",
    lessons: ["m14-l04", "m14-l05", "m14-l06", "m16-l05", "m26-l05", "m14-l08", "m17-l07"].map(ref),
  },
];

const byId = new Map(GOALS.map((g) => [g.id, g]));

export function getGoal(id: string | undefined): Goal | undefined {
  return id ? byId.get(id) : undefined;
}

export interface ResolvedGoalLesson {
  module: Module;
  lesson: Lesson;
}

/** Leçons de l'objectif, résolues dans le contenu embarqué (les références inconnues sont ignorées). */
export function goalLessons(goal: Goal): ResolvedGoalLesson[] {
  const out: ResolvedGoalLesson[] = [];
  for (const r of goal.lessons) {
    const module = getModule(r.moduleId);
    const lesson = getLesson(module, r.lessonId);
    if (module && lesson) out.push({ module, lesson });
  }
  return out;
}

/** Nombre de leçons faites et index de la prochaine à faire (undefined si tout est fait). */
export function goalProgress(
  goal: Goal,
  completedLessons: Readonly<Record<string, unknown>>,
): { done: number; total: number; nextIndex: number | undefined } {
  const done = goal.lessons.filter((r) => r.lessonId in completedLessons).length;
  const next = goal.lessons.findIndex((r) => !(r.lessonId in completedLessons));
  return { done, total: goal.lessons.length, nextIndex: next === -1 ? undefined : next };
}

/** Modules distincts touchés par l'objectif, dans l'ordre d'apparition. */
export function goalModuleIds(goal: Goal): string[] {
  return [...new Set(goal.lessons.map((r) => r.moduleId))];
}
