// Deep links des notifications : skalzy://<chemin> <-> chemin expo-router.

export const APP_SCHEME = "skalzy";

/** Écrans qu'une notification peut ouvrir (tout le reste retombe sur l'accueil). */
const ALLOWED = [
  /^\/learn$/,
  /^\/profile$/,
  /^\/paywall$/,
  /^\/alerts$/,
  /^\/out-of-hearts$/,
  /^\/notifications-settings$/,
  /^\/module\/[\w-]+$/,
  /^\/lesson\/[\w-]+\/[\w-]+$/,
];

export const HOME_PATH = "/learn";

/** « /lesson/m01/l2 » -> « skalzy://lesson/m01/l2 ». */
export function toDeepLink(path: string): string {
  return `${APP_SCHEME}://${path.replace(/^\/+/, "")}`;
}

/**
 * URL d'une notification -> chemin à ouvrir. Accepte « skalzy://x », « skalzy:///x » et « /x » ;
 * un chemin inconnu ou mal formé renvoie l'accueil.
 */
export function deepLinkToPath(url: unknown): string {
  if (typeof url !== "string" || url.length === 0) return HOME_PATH;
  const withoutScheme = url.startsWith(`${APP_SCHEME}://`) ? url.slice(APP_SCHEME.length + 3) : url;
  const path = `/${withoutScheme.replace(/^\/+/, "").split(/[?#]/)[0].replace(/\/+$/, "")}`;
  return ALLOWED.some((re) => re.test(path)) ? path : HOME_PATH;
}
