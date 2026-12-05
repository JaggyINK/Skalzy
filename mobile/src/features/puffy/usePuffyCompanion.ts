import * as Haptics from "expo-haptics";
import { useCallback, useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Alert } from "react-native";

import { SHOP_REFUSAL_TEXT } from "../../lib/motivation/shop";
import { canFeed, type Hunger, moodLine } from "../../lib/puffy/care";
import type { PuffyPose } from "../../mascot/getPuffy";
import { purchaseWithGems } from "../../services/gems";
import { playSound } from "../../services/sounds";
import { useIsPro } from "../../store/entitlementsStore";
import { usePuffy } from "../../store/puffyStore";
import { usePuffyHunger } from "./usePuffyHunger";

export const HUNGER_LABEL: Record<Hunger, string> = { full: "Rassasié", hungry: "Petit creux", starving: "Affamé" };
const HUNGER_POSE: Record<Hunger, PuffyPose> = { full: "base", hungry: "reflechit", starving: "degonfle" };
/** Tours de Puffy quand on joue avec lui (tirés au hasard). */
const TRICKS: readonly { pose: PuffyPose; line: string }[] = [
  { pose: "fete", line: "Puffy fait une pirouette !" },
  { pose: "bravo", line: "Puffy attrape la bulle au vol !" },
  { pose: "gonfle", line: "Puffy se gonfle pour te faire rire !" },
  { pose: "oups", line: "Puffy a raté son plongeon… et ça le fait rire." },
];

/** État et actions du compagnon (Profil et aquarium plein écran) : faim, câlin, repas, jeu. */
export function usePuffyCompanion({ inTank = false }: { inTank?: boolean } = {}) {
  const isPro = useIsPro();
  const care = usePuffy((s) => s.care);
  const autoFeedPro = usePuffy((s) => s.autoFeedPro);
  const hunger = usePuffyHunger();
  const [react, setReact] = useState(0);
  const [moment, setMoment] = useState<{ pose: PuffyPose; line: string } | null>(null);
  const [feeding, setFeeding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    usePuffy.getState().ensureStarted();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  /** Réaction passagère (pose + phrase), puis retour à l'humeur du moment. */
  const flash = useCallback((next: { pose: PuffyPose; line: string }) => {
    // accessibilityLiveRegion n'existe que sur Android : sur iOS, VoiceOver lit la réaction ainsi.
    AccessibilityInfo.announceForAccessibility(next.line);
    setMoment(next);
    setReact((k) => k + 1);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMoment(null), 2600);
  }, []);

  const pet = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    usePuffy.getState().pet();
    flash({ pose: hunger === "starving" ? "degonfle" : "bravo", line: hunger === "full" ? "Puffy adore les câlins !" : "Un câlin, ça fait du bien… mais il a faim !" });
  }, [flash, hunger]);

  const play = useCallback(() => {
    void Haptics.selectionAsync();
    usePuffy.getState().play();
    flash(TRICKS[Math.floor(Math.random() * TRICKS.length)]);
  }, [flash]);

  const fedToday = !canFeed(care, new Date());
  const freeMeal = isPro && autoFeedPro;

  const feed = useCallback(async () => {
    if (fedToday || feeding) return;
    if (freeMeal) {
      usePuffy.getState().markFed();
    } else {
      setFeeding(true);
      const result = await purchaseWithGems({ kind: "feed" });
      setFeeding(false);
      // Le serveur dit que Puffy a déjà mangé aujourd'hui (autre appareil, réinstallation) : on le note.
      if (!result.ok && result.reason === "max") usePuffy.getState().markFed();
      if (!result.ok) {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
        Alert.alert("Repas impossible", result.reason === "max" ? "Puffy a déjà mangé aujourd'hui." : SHOP_REFUSAL_TEXT[result.reason]);
        return;
      }
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playSound("correct");
    flash({ pose: "gonfle", line: "Miam ! Puffy est rassasié pour la journée." });
  }, [fedToday, feeding, freeMeal, flash]);

  return {
    isPro,
    hunger,
    fedToday,
    freeMeal,
    feeding,
    react,
    pose: moment?.pose ?? HUNGER_POSE[hunger],
    line:
      moment?.line ??
      (inTank && hunger === "full" ? "Touche Puffy pour lui faire un câlin." : moodLine(hunger, care.petsToday.day === null ? 0 : care.petsToday.count)),
    pet,
    play,
    feed,
  };
}
