import { type Href, router } from "expo-router";

/**
 * Retour : l'écran précédent, ou l'accueil quand l'écran est le premier de la pile (ouvert à froid par un
 * lien skalzy://…, un lien de parrainage partagé, une notification). Sans ce repli, le bouton ne fait rien.
 */
export function goBack(fallback: Href = "/learn"): void {
  if (router.canGoBack()) router.back();
  else router.replace(fallback);
}
