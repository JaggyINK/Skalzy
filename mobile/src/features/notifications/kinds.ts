import type { NotificationKind } from "../../lib/notifications/types";

export const KIND_META: Record<NotificationKind, { icon: string; label: string; caption: string }> = {
  dailyReminder: { icon: "📅", label: "Rappel quotidien", caption: "À l'heure choisie, sauf si ton objectif du jour est atteint" },
  streakDanger: { icon: "🔥", label: "Série en danger", caption: "Vers 21 h, si tu n'as pas encore fait de leçon" },
  heartsRefilled: { icon: "❤️", label: "Vies rechargées", caption: "Quand tes 5 vies sont de retour (version gratuite)" },
  energyEnding: { icon: "⚡", label: "Fin d'énergie", caption: "1 h avant la fin d'un pack d'énergie" },
  weeklyRecap: { icon: "📊", label: "Récap de la semaine", caption: "Le dimanche à 18 h, tes XP de la semaine" },
  trialEnding: { icon: "⭐", label: "Fin de l'essai gratuit", caption: "2 jours avant la fin de ton essai Pro" },
};
