import Foundation
#if canImport(FoundationModels)
import FoundationModels
#endif

/// Modèle de langage d'Apple, sur l'appareil : aucune donnée ne quitte l'iPhone, aucune clé API.
enum PuffyAiEngine {
  /// "available", "deviceNotEligible", "appleIntelligenceNotEnabled", "modelNotReady",
  /// "unsupportedLocale", "unsupportedOS" ou "unknown".
  static func availability() -> String {
    #if canImport(FoundationModels)
    if #available(iOS 26.0, *) {
      let model = SystemLanguageModel.default
      switch model.availability {
      case .available:
        return model.supportsLocale(Locale(identifier: "fr_FR")) ? "available" : "unsupportedLocale"
      case .unavailable(.deviceNotEligible):
        return "deviceNotEligible"
      case .unavailable(.appleIntelligenceNotEnabled):
        return "appleIntelligenceNotEnabled"
      case .unavailable(.modelNotReady):
        return "modelNotReady"
      default:
        return "unknown"
      }
    }
    #endif
    return "unsupportedOS"
  }

  /// Une question, une session neuve (pas d'historique). Renvoie ["status": "ok", "text": …]
  /// ou ["status": "guardrail" | "tooLong" | "unsupportedLocale" | "unavailable" | "failed"].
  static func answer(instructions: String, prompt: String) async -> [String: String] {
    #if canImport(FoundationModels)
    if #available(iOS 26.0, *) {
      guard SystemLanguageModel.default.isAvailable else { return ["status": "unavailable"] }
      let session = LanguageModelSession(instructions: instructions)
      let options = GenerationOptions(temperature: 0.3, maximumResponseTokens: 400)
      do {
        let response = try await session.respond(to: prompt, options: options)
        return ["status": "ok", "text": response.content]
      } catch let error as LanguageModelSession.GenerationError {
        switch error {
        case .guardrailViolation:
          return ["status": "guardrail"]
        case .exceededContextWindowSize:
          return ["status": "tooLong"]
        case .unsupportedLanguageOrLocale:
          return ["status": "unsupportedLocale"]
        default:
          return ["status": "failed"]
        }
      } catch {
        return ["status": "failed"]
      }
    }
    #endif
    return ["status": "unavailable"]
  }
}
