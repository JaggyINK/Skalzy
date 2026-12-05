// Modèle de langage d'Apple, sur l'iPhone (modules/puffy-ai). Aucune clé, aucun serveur, rien ne quitte l'appareil.
import { type AiAnswer, type AiAvailability, PuffyAiNativeModule } from "../../../modules/puffy-ai";

export type { AiAnswer, AiAvailability };

/** "notInThisBuild" : Expo Go ou tests, où le module natif n'existe pas. */
export type AiStatus = AiAvailability | "notInThisBuild";

export function aiStatus(): AiStatus {
  if (!PuffyAiNativeModule) return "notInThisBuild";
  try {
    return PuffyAiNativeModule.availability();
  } catch {
    return "unknown";
  }
}

const ANSWER_TIMEOUT_MS = 25_000;

export async function askOnDevice(instructions: string, prompt: string): Promise<AiAnswer> {
  if (!PuffyAiNativeModule) return { status: "unavailable" };
  try {
    // Délai maximum : sans réponse du modèle, on bascule sur les passages des cours (pas de blocage).
    const answer = await Promise.race([
      PuffyAiNativeModule.answer(instructions, prompt),
      new Promise<{ status: "failed" }>((resolve) => setTimeout(() => resolve({ status: "failed" }), ANSWER_TIMEOUT_MS)),
    ]);
    // Réponse vide : traitée comme un échec (on montre alors les passages).
    return answer.status === "ok" && !answer.text.trim() ? { status: "failed" } : answer;
  } catch {
    return { status: "failed" };
  }
}
