import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { getOutfit, type OutfitId } from "../lib/motivation/shop";
import type { PuffyPose } from "../mascot/getPuffy";
import { Icon } from "./Icon";

/**
 * Repères de chaque pose, en fraction de la taille de l'image : centre des yeux, haut du corps
 * (sous les piquants), bas du corps et largeur du corps. Mesurés sur les images 512².
 */
interface PoseAnchors {
  eyesX: number;
  eyesY: number;
  headX: number;
  headY: number;
  bodyBottom: number;
  width: number;
}

const BASE: PoseAnchors = { eyesX: 0.39, eyesY: 0.42, headX: 0.47, headY: 0.17, bodyBottom: 0.8, width: 0.7 };

const ANCHORS: Record<PuffyPose, PoseAnchors> = {
  base: BASE,
  oups: BASE,
  fete: { eyesX: 0.46, eyesY: 0.37, headX: 0.49, headY: 0.17, bodyBottom: 0.8, width: 0.64 },
  bravo: { eyesX: 0.46, eyesY: 0.39, headX: 0.47, headY: 0.2, bodyBottom: 0.84, width: 0.68 },
  reflechit: { eyesX: 0.45, eyesY: 0.42, headX: 0.46, headY: 0.18, bodyBottom: 0.84, width: 0.7 },
  gonfle: { eyesX: 0.45, eyesY: 0.37, headX: 0.49, headY: 0.15, bodyBottom: 0.86, width: 0.78 },
  degonfle: { eyesX: 0.46, eyesY: 0.51, headX: 0.49, headY: 0.39, bodyBottom: 0.74, width: 0.46 },
};

interface Placement {
  x: number;
  y: number;
  /** Taille du glyphe, en fraction de la taille de Puffy. */
  scale: number;
  rotate: string;
}

function placement(outfit: OutfitId, a: PoseAnchors): Placement {
  const k = a.width / BASE.width;
  switch (outfit) {
    case "glasses":
      return { x: a.eyesX, y: a.eyesY + 0.01, scale: 0.34 * k, rotate: "-3deg" };
    case "cap":
      return { x: a.headX, y: a.headY - 0.05 * k, scale: 0.34 * k, rotate: "-10deg" };
    case "crown":
      return { x: a.headX, y: a.headY - 0.07 * k, scale: 0.3 * k, rotate: "6deg" };
    case "scarf":
      return { x: a.headX + 0.02, y: a.bodyBottom - 0.1 * k, scale: 0.3 * k, rotate: "-6deg" };
  }
}

/** Tenue de Puffy : l'icône 3D de la tenue, positionnée sur la pose. */
export const PuffyOutfit = memo(function PuffyOutfit({ outfit, pose, size }: { outfit: OutfitId; pose: PuffyPose; size: number }) {
  const p = placement(outfit, ANCHORS[pose] ?? BASE);
  // Les icônes ont une marge transparente : un peu plus grandes que l'ancien glyphe pour le même rendu.
  const box = Math.max(12, size * p.scale * 1.3);
  return (
    <View
      pointerEvents="none"
      style={[styles.box, { width: box, height: box, left: size * p.x - box / 2, top: size * p.y - box / 2, transform: [{ rotate: p.rotate }] }]}
    >
      <Icon name={getOutfit(outfit).icon} size={box} />
    </View>
  );
});

const styles = StyleSheet.create({
  box: { position: "absolute", alignItems: "center", justifyContent: "center" },
});
