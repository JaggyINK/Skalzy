// Messages de Puffy : plusieurs formulations par type, tutoiement, ton léger, jamais culpabilisant.
import type { NotificationKind } from "./types";

export interface MessageContext {
  /** Série en cours (jours). */
  streak: number;
  /** XP de la semaine (récap). */
  weekXp: number;
}

export interface Message {
  title: string;
  body: string;
}

type Template = (ctx: MessageContext) => Message;

const days = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;

export const MESSAGES: Record<NotificationKind, readonly Template[]> = {
  dailyReminder: [
    () => ({ title: "C'est l'heure de Puffy 🐡", body: "5 minutes de business et tu repars plus malin. On y va ?" }),
    () => ({ title: "Petite leçon, gros effet", body: "Ta prochaine leçon t'attend. Promis, elle ne mord pas (moi non plus)." }),
    () => ({ title: "Puffy se gonfle d'impatience", body: "Une leçon rapide ensemble ? Je garde ta place au chaud." }),
    () => ({ title: "Ton futur business te dit merci", body: "Une leçon aujourd'hui, un pas de plus vers ta boutique. Go ?" }),
    () => ({ title: "Pause café ? Pause leçon ☕", body: "Le temps d'un café, tu boucles une leçon. Deal ?" }),
  ],
  streakDanger: [
    ({ streak }) => ({ title: `Ta série de ${days(streak)} tremble 🔥`, body: "Une leçon avant minuit et elle est sauvée. Je compte sur toi !" }),
    ({ streak }) => ({ title: "Alerte flamme 🔥", body: `${days(streak)} d'affilée, ce serait bête de s'arrêter là. 3 minutes suffisent.` }),
    ({ streak }) => ({ title: "Puffy retient son souffle", body: `Ta série de ${days(streak)} a besoin d'une petite leçon ce soir. On la sauve ?` }),
    () => ({ title: "Dernier appel avant minuit 🌙", body: "Une leçon express et ta série continue. Tu gères." }),
  ],
  heartsRefilled: [
    () => ({ title: "Tes 5 vies sont de retour ❤️", body: "Puffy est regonflé à bloc. Une leçon pour fêter ça ?" }),
    () => ({ title: "Vies rechargées !", body: "Plein pot, prêt à repartir. Et toi ?" }),
    () => ({ title: "❤️❤️❤️❤️❤️", body: "Tes vies sont au max : c'est le moment parfait pour reprendre." }),
  ],
  energyEnding: [
    () => ({ title: "Ton énergie s'épuise ⚡", body: "Plus qu'une heure de vies illimitées. Profites-en pour enchaîner !" }),
    () => ({ title: "Dernière heure d'énergie", body: "Encore 60 minutes sans compter les erreurs. Une dernière leçon ?" }),
    () => ({ title: "Tic-tac ⚡", body: "Ton pack d'énergie se termine dans 1 h. Fonce !" }),
  ],
  weeklyRecap: [
    ({ weekXp }) => ({ title: "Ton récap de la semaine 📊", body: `${weekXp} XP cette semaine. Puffy est fier de toi (et un peu jaloux).` }),
    ({ weekXp }) => ({ title: "Semaine bouclée !", body: `${weekXp} XP en 7 jours. On vise encore plus haut la semaine prochaine ?` }),
    ({ weekXp }) => ({ title: "Bilan du dimanche ✨", body: `${weekXp} XP au compteur cette semaine. Joli travail !` }),
  ],
  trialEnding: [
    () => ({
      title: "Ton essai Pro se termine dans 2 jours",
      body: "Sans action de ta part, l'abonnement démarre automatiquement. Tu peux le gérer depuis ton profil.",
    }),
    () => ({
      title: "Plus que 2 jours d'essai Pro ⭐",
      body: "Tu gardes tout si tu continues. Pour arrêter, c'est dans ton profil, en deux tapes.",
    }),
  ],
};

/** Récap d'une semaine sans XP : on encourage, on ne gronde pas. */
const RECAP_ZERO: readonly Template[] = [
  () => ({ title: "Nouvelle semaine, nouveau départ", body: "Semaine calme ? Pas de souci. Une petite leçon demain pour relancer la machine ?" }),
  () => ({ title: "Puffy t'a gardé une place 🐡", body: "Tes leçons t'attendent, sans pression. On s'y remet quand tu veux." }),
];

export function templatesFor(kind: NotificationKind, ctx: MessageContext): readonly Template[] {
  return kind === "weeklyRecap" && ctx.weekXp <= 0 ? RECAP_ZERO : MESSAGES[kind];
}

/**
 * Tire un indice parmi `count` formulations, jamais égal à `previous` (pas de répétition immédiate).
 * `random` est injectable pour les tests.
 */
export function pickMessageIndex(count: number, previous: number | undefined, random: () => number = Math.random): number {
  if (count <= 1) return 0;
  const hasPrevious = previous !== undefined && previous >= 0 && previous < count;
  if (!hasPrevious) return Math.min(count - 1, Math.floor(random() * count));
  const index = Math.min(count - 2, Math.floor(random() * (count - 1)));
  return index >= previous ? index + 1 : index;
}

export function renderMessage(kind: NotificationKind, index: number, ctx: MessageContext): Message {
  const templates = templatesFor(kind, ctx);
  return templates[Math.min(Math.max(0, index), templates.length - 1)](ctx);
}
