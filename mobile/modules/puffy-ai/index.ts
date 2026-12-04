import { requireOptionalNativeModule } from "expo";

/** Statut renvoyé par le module natif (voir ios/PuffyAiEngine.swift). */
export type AiAvailability =
  | "available"
  | "deviceNotEligible"
  | "appleIntelligenceNotEnabled"
  | "modelNotReady"
  | "unsupportedLocale"
  | "unsupportedOS"
  | "unknown";

export type AiAnswer =
  | { status: "ok"; text: string }
  | { status: "guardrail" | "tooLong" | "unsupportedLocale" | "unavailable" | "failed" };

interface PuffyAiNative {
  availability(): AiAvailability;
  answer(instructions: string, prompt: string): Promise<AiAnswer>;
}

/** null dans Expo Go et dans les tests : le module n'existe que dans les builds de l'app. */
export const PuffyAiNativeModule = requireOptionalNativeModule<PuffyAiNative>("PuffyAi");
