import { memo, useCallback, useEffect, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

/** Pointillés comme ceux du parcours d'un module (features/module/PathTrail) : des View rondes, sans SVG. */
export const RAIL_DOT = 6;
const RAIL_GAP = 6;

/** Nombre de points qui tiennent dans une hauteur donnée. */
const dotsFor = (height: number) => Math.max(0, Math.floor((height + RAIL_GAP) / (RAIL_DOT + RAIL_GAP)));

interface DottedSegmentProps {
  color: string;
  /** Hauteur fixe ; sinon le segment remplit la place restante (flex: 1). */
  height?: number;
}

/** Tronçon vertical en pointillés : juste assez de points pour sa hauteur (mesurée s'il remplit la place). */
export const DottedSegment = memo(function DottedSegment({ color, height }: DottedSegmentProps) {
  const [measured, setMeasured] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => setMeasured(e.nativeEvent.layout.height), []);
  const count = dotsFor(height ?? measured);
  return (
    <View
      onLayout={height === undefined ? onLayout : undefined}
      style={[styles.segment, height === undefined ? styles.fill : { height }]}
    >
      {/* Points dans un calque absolu : ils ne donnent aucune hauteur au segment. Sinon, une carte
          dépliée puis repliée resterait aussi haute que les points dessinés pour la version dépliée. */}
      <View style={styles.dots}>
        {Array.from({ length: count }, (_, k) => (
          <View key={k} style={[styles.dot, { backgroundColor: color }]} />
        ))}
      </View>
    </View>
  );
});

/** Halo qui respire autour du nœud « à faire maintenant ». Arrêté avec « Réduire les animations ». */
export function PulseRing({ size, color, active }: { size: number; color: string; active: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (!active) {
      cancelAnimation(t);
      t.value = 0;
      return;
    }
    t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.out(Easing.quad) }), -1);
    return () => cancelAnimation(t);
  }, [active, t]);
  const anim = useAnimatedStyle(() => ({ opacity: 0.5 * (1 - t.value), transform: [{ scale: 1 + t.value * 0.6 }] }));
  if (!active) return null;
  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ring, { width: size, height: size, borderRadius: size / 2, borderColor: color }, anim]}
    />
  );
}

const styles = StyleSheet.create({
  segment: { width: RAIL_DOT, overflow: "hidden", alignSelf: "center" },
  dots: { position: "absolute", top: 0, left: 0, right: 0, alignItems: "center", gap: RAIL_GAP },
  fill: { flex: 1, minHeight: RAIL_DOT },
  dot: { width: RAIL_DOT, height: RAIL_DOT, borderRadius: RAIL_DOT / 2 },
  ring: { position: "absolute", borderWidth: 3 },
});
