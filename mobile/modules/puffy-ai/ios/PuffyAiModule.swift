import ExpoModulesCore

/// Pont JS : `availability()` (synchrone) et `answer(instructions, prompt)` (asynchrone).
/// Toute la logique est dans PuffyAiEngine (sans dépendance à Expo).
public class PuffyAiModule: Module {
  public func definition() -> ModuleDefinition {
    Name("PuffyAi")

    Function("availability") { () -> String in
      PuffyAiEngine.availability()
    }

    AsyncFunction("answer") { (instructions: String, prompt: String) async -> [String: String] in
      await PuffyAiEngine.answer(instructions: instructions, prompt: prompt)
    }
  }
}
