import { memo } from "react";
import { StyleSheet, Text, View } from "react-native";

import { getOutfit, type OutfitId } from "../lib/motivation/shop";
import type { PuffyPose } from "../mascot/getPuffy";
import { GLYPH_SHADOW } from "../theme/themes";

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

/** Tenue de Puffy : un emoji positionné sur la pose (aucune image en plus, rendu net à toute taille). */
export const PuffyOutfit = memo(function PuffyOutfit({ outfit, pose, size }: { outfit: OutfitId; pose: PuffyPose; size: number }) {
  const p = placement(outfit, ANCHORS[pose] ?? BASE);
  const fontSize = Math.max(8, size * p.scale);
  const box = fontSize * 1.4;
  return (
    <View
      pointerEvents="none"
      style={[styles.box, { width: box, height: box, left: size * p.x - box / 2, top: size * p.y - box / 2, transform: [{ rotate: p.rotate }] }]}
    >
      <Text allowFontScaling={false} style={[styles.glyph, { fontSize, lineHeight: box }]}>
        {getOutfit(outfit).emoji}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  box: { position: "absolute", alignItems: "center", justifyContent: "center" },
  glyph: { textAlign: "center", textShadowColor: GLYPH_SHADOW, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
});
