import { router, useNavigation } from "expo-router";
import { useCallback } from "react";

/** Ferme toute la feuille « Compte » (pile imbriquée), quel que soit l'écran affiché. */
export function useCloseAccount() {
  const navigation = useNavigation();
  return useCallback(() => {
    const parent = navigation.getParent();
    if (parent?.canGoBack()) parent.goBack();
    else if (router.canGoBack()) router.back();
    else router.replace("/learn");
  }, [navigation]);
}
