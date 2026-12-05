import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from "react-native-reanimated";

/** Bulles : position (fraction de la largeur), taille (fraction de Puffy), durée de montée, pause avant. */
const BUBBLES = [
  { x: 0.08, r: 0.07, rise: 3600, delay: 0 },
  { x: 0.86, r: 0.05, rise: 3000, delay: 1400 },
  { x: 0.18, r: 0.04, rise: 2600, delay: 2600 },
  { x: 0.78, r: 0.08, rise: 4200, delay: 3800 },
] as const;
/** Pause entre deux passages d'une même bulle : l'effet reste « par-ci, par-là ». */
const REST_MS = 3200;

interface AquariumBubblesProps {
  size: number;
  /** Contour (couleur principale du thème) et remplissage (teinte du thème). */
  stroke: string;
  fill: string;
}

/**
 * Petites bulles qui montent autour de Puffy, comme dans un aquarium, aux couleurs du thème.
 * Purement décoratif (masqué à VoiceOver, sans toucher) ; à ne pas afficher avec « Réduire les animations ».
 */
export const AquariumBubbles = memo(function AquariumBubbles({ size, stroke, fill }: AquariumBubblesProps) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {BUBBLES.map((b, i) => (
        <Bubble key={i} size={size} {...b} stroke={stroke} fill={fill} />
      ))}
    </View>
  );
});

function Bubble({ size, x, r, rise, delay, stroke, fill }: { size: number; x: number; r: number; rise: number; delay: number; stroke: string; fill: string }) {
  const t = useSharedValue(0);
  const d = Math.max(4, Math.round(size * r));

  useEffect(() => {
    t.value = withDelay(delay, withRepeat(withDelay(REST_MS, withTiming(1, { duration: rise, easing: Easing.out(Easing.quad) })), -1));
    return () => cancelAnimation(t);
  }, [t, delay, rise]);

  const anim = useAnimatedStyle(() => {
    const p = t.value;
    // Monte du bas vers le haut en ondulant ; apparaît puis s'efface (et grossit un peu en montant).
    return {
      opacity: p === 0 ? 0 : Math.min(1, p * 5) * (1 - p) * 0.9,
      transform: [
        { translateY: (1 - p) * size * 0.75 },
        { translateX: Math.sin(p * Math.PI * 3) * size * 0.03 },
        { scale: 0.7 + p * 0.5 },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bubble,
        { left: size * x - d / 2, top: size * 0.05, width: d, height: d, borderRadius: d / 2, borderColor: stroke, backgroundColor: fill },
        anim,
      ]}
    >
      <View style={[styles.shine, { width: d * 0.3, height: d * 0.3, borderRadius: d * 0.15 }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bubble: { position: "absolute", borderWidth: 1.5, opacity: 0 },
  shine: { position: "absolute", top: "18%", left: "22%", backgroundColor: "rgba(255,255,255,0.8)" },
});
