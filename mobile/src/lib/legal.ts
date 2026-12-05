// Textes et liens légaux affichés dans l'app (source : docs/legal/cgu-cgv.md).
import type { Plan } from "../services/purchases/catalog";

/** Adresses publiques des documents (fiche App Store, site). Dans l'app, ils sont lus hors ligne (écran legal/[page]). */
export const LEGAL_URLS = {
  terms: "https://skalzy.app/cgu",
  privacy: "https://skalzy.app/confidentialite",
  legalNotice: "https://skalzy.app/mentions-legales",
} as const;

export type LegalPage = keyof typeof LEGAL_URLS;

export const LEGAL_TITLES: Record<LegalPage, string> = {
  terms: "Conditions générales (CGU / CGV)",
  privacy: "Politique de confidentialité",
  legalNotice: "Mentions légales",
};

// Object.hasOwn : « toString » ou « constructor » (lien skalzy://legal/toString) ne sont pas des pages.
export const isLegalPage = (value: unknown): value is LegalPage => typeof value === "string" && Object.hasOwn(LEGAL_TITLES, value);

export const SUPPORT_EMAIL = "app.skalzy@gmail.com";

/** Réglages Apple où l'on gère / résilie l'abonnement. */
export const MANAGE_SUBSCRIPTIONS_URL = "itms-apps://apps.apple.com/account/subscriptions";

/** Version du texte de renonciation : à incrémenter si le texte change. */
export const WITHDRAWAL_WAIVER_VERSION = "2026-12-cgu-art9";

/**
 * Accord préalable exprès + renonciation expresse au droit de rétractation
 * (CGU art. 9, Code de la consommation art. L221-28 13°).
 */
export const WITHDRAWAL_WAIVER_TEXT =
  "Je demande l'accès immédiat à mon achat (contenu numérique) et je reconnais perdre ainsi mon droit de rétractation (art. L221-28 13° du Code de la consommation).";

/** Mention sous le bouton d'abonnement : prix, durée, renouvellement automatique, résiliation (CGU art. 6). */
export function subscriptionDisclosure(plan: Pick<Plan, "period" | "priceLabel" | "trialDays">): string {
  const duration = plan.period === "year" ? "1 an" : "1 mois";
  const start = plan.trialDays
    ? `Essai gratuit de ${plan.trialDays} jours, puis ${plan.priceLabel}, débité sur ton compte Apple à la fin de l'essai.`
    : `${plan.priceLabel}, débité sur ton compte Apple à la confirmation de l'achat.`;
  return (
    `${start} Abonnement de ${duration} renouvelé automatiquement au même prix, ` +
    `sauf résiliation au moins 24 h avant la fin de la période en cours. ` +
    `Résilie à tout moment dans Réglages → [ton nom] → Abonnements.`
  );
}
