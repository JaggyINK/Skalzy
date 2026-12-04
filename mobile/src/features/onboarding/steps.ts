// Étapes du questionnaire d'accueil (app/onboarding.tsx). Logique pure, testée dans onboarding-steps.test.ts.
// Les notifications ne sont pas demandées ici : Puffy les propose après la 1re leçon.

export const ALL_ONBOARDING_STEPS = ["welcome", "goal", "level", "pace", "theme", "pseudo", "account", "pro"] as const;
export type OnboardingStep = (typeof ALL_ONBOARDING_STEPS)[number];

export interface OnboardingContext {
  /** Déjà connecté : l'étape « Crée ton compte » est sautée (y compris si la connexion arrive pendant l'étape). */
  signedIn: boolean;
  /** Comptes disponibles dans ce build (Supabase configuré) ; sinon l'étape compte n'a pas de sens. */
  accountsAvailable: boolean;
  /** Le compte connecté a déjà un pseudo : pas besoin d'en choisir un. */
  hasPseudo: boolean;
  /** Déjà Pro en arrivant dans l'onboarding (parrainage, restauration…) : pas d'offre Pro. */
  proAtStart: boolean;
}

/** Étapes visibles, dans l'ordre. */
export function onboardingSteps(ctx: OnboardingContext): OnboardingStep[] {
  return ALL_ONBOARDING_STEPS.filter((step) => {
    // Pseudo unique (ligues, amis) : choisi avant le compte, qui le reçoit à sa création.
    if (step === "pseudo") return ctx.accountsAvailable && !ctx.hasPseudo;
    if (step === "account") return ctx.accountsAvailable && !ctx.signedIn;
    if (step === "pro") return !ctx.proAtStart;
    return true;
  });
}

/**
 * Étape réellement affichée : si l'étape courante n'est plus visible (connexion réussie pendant
 * « Crée ton compte »), on passe à la suivante visible dans l'ordre complet.
 */
export function resolveStep(step: OnboardingStep, ctx: OnboardingContext): OnboardingStep {
  const steps = onboardingSteps(ctx);
  if (steps.includes(step)) return step;
  const from = ALL_ONBOARDING_STEPS.indexOf(step);
  return ALL_ONBOARDING_STEPS.slice(from + 1).find((s) => steps.includes(s)) ?? steps[steps.length - 1];
}

/** Étape suivante, ou null si c'est la dernière (l'onboarding se termine). */
export function nextStep(step: OnboardingStep, ctx: OnboardingContext): OnboardingStep | null {
  const steps = onboardingSteps(ctx);
  const i = steps.indexOf(resolveStep(step, ctx));
  return steps[i + 1] ?? null;
}

/** Étape précédente, ou null sur la première. */
export function previousStep(step: OnboardingStep, ctx: OnboardingContext): OnboardingStep | null {
  const steps = onboardingSteps(ctx);
  const i = steps.indexOf(resolveStep(step, ctx));
  return i > 0 ? steps[i - 1] : null;
}

/** Avancement de la barre du haut, de 0 (accueil) à 1 (dernière étape). */
export function stepProgress(step: OnboardingStep, ctx: OnboardingContext): number {
  const steps = onboardingSteps(ctx);
  const i = steps.indexOf(resolveStep(step, ctx));
  return steps.length > 1 ? i / (steps.length - 1) : 1;
}
