import { type Href, router } from "expo-router";

import { currentLives } from "../lives/useLives";

/** Ouvre un écran depuis une notification ou une alerte. À 0 vie, une leçon ouvre « Plus de vies ». */
export function openAppPath(path: string): void {
  if (path.startsWith("/lesson/") && currentLives().blocked) {
    router.push("/out-of-hearts");
    return;
  }
  router.push(path as Href);
}
