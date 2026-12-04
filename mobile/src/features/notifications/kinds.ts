import type { NotificationKind } from "../../lib/notifications/types";
import type { IconName } from "../../icons/icons.generated";

export const KIND_META: Record<NotificationKind, { icon: IconName; label: string; caption: string }> = {
  dailyReminder: { icon: "calendar", label: "Rappel quotidien", caption: "À l'heure choisie, sauf si ton objectif du jour est atteint" },
  streakDanger: { icon: "flame", label: "Série en danger", caption: "Vers 21 h, si tu n'as pas encore fait de leçon" },
  heartsRefilled: { icon: "heart", label: "Vies rechargées", caption: "Quand tes 5 vies sont de retour (version gratuite)" },
  energyEnding: { icon: "hourglass", label: "Fin des vies illimitées", caption: "1 h avant la fin d'un pack de vies illimitées" },
  weeklyRecap: { icon: "chart", label: "Récap de la semaine", caption: "Le dimanche à 18 h, tes XP de la semaine" },
  trialEnding: { icon: "star", label: "Fin de l'essai gratuit", caption: "2 jours avant la fin de ton essai Pro" },
};
