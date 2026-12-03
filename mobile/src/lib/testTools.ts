// Outils de test (menu « Outils de test ») : visibles en développement, ou dans un build qui définit
// EXPO_PUBLIC_TEST_TOOLS=1 (builds TestFlight internes). Jamais dans un build de production sans cette variable.

export interface TestToolsEnv {
  /** `__DEV__` : bundle de développement (Metro, Expo Go, build de dev). */
  isDev: boolean;
  /** Valeur brute de EXPO_PUBLIC_TEST_TOOLS. Seul « 1 » active les outils. */
  flag: string | undefined;
}

export function areTestToolsEnabled({ isDev, flag }: TestToolsEnv): boolean {
  return isDev || flag?.trim() === "1";
}

/**
 * Lu une fois au chargement. `process.env.EXPO_PUBLIC_TEST_TOOLS` est écrit en toutes lettres : Expo remplace
 * cette expression par sa valeur au moment du build (une autre forme d'accès ne serait pas remplacée).
 */
export const TEST_TOOLS_ENABLED = areTestToolsEnabled({ isDev: __DEV__, flag: process.env.EXPO_PUBLIC_TEST_TOOLS });
