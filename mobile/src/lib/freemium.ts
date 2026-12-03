// Règle freemium : 3 modules au choix en version gratuite.
// Un module est « consommé » dès qu'on démarre sa première leçon ; il reste accessible ensuite.

export const FREE_MODULE_LIMIT = 3;

export type ModuleAccess = "open" | "free_slot" | "paywall";

/**
 * - `open` : Pro, ou module déjà démarré ;
 * - `free_slot` : pas encore démarré, mais il reste une place gratuite (le démarrer la consomme) ;
 * - `paywall` : limite atteinte.
 */
export function moduleAccess(moduleId: string, startedModules: readonly string[], isPro: boolean): ModuleAccess {
  if (isPro || startedModules.includes(moduleId)) return "open";
  return startedModules.length < FREE_MODULE_LIMIT ? "free_slot" : "paywall";
}

export function freeSlotsLeft(startedModules: readonly string[]): number {
  return Math.max(0, FREE_MODULE_LIMIT - startedModules.length);
}
