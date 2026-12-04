import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import type { PathDot } from "./pathGeometry";

export const DOT_SIZE = 9;
export const DOT_SPACING = 15;

/** Vague de luminosité qui court le long du tronçon parcouru, vers le nœud en cours. */
const WAVE_MS = 2200;
/** Dépassement de la phase au-delà de 1 : courte pause entre deux vagues. */
const WAVE_OVERSHOOT = 1.35;
/** Demi-largeur de la vague, en fraction de la longueur animée. */
const WAVE_WIDTH = 0.16;
/** Nombre max. de tronçons animés juste avant le nœud en cours (coût par frame borné). */
const WAVE_SEGMENTS = 2;

interface PathTrailProps {
  dots: readonly PathDot[];
  /** done[i] : tronçon i (nœud i → i + 1) déjà parcouru. */
  done: readonly boolean[];
  /** Index du nœud en cours (-1 s'il n'y en a pas) : la vague court vers lui. */
  currentIndex: number;
  doneColor: string;
  todoColor: string;
  reduceMotion: boolean;
}

/**
 * Tracé en pointillés du chemin : de simples View rondes positionnées en absolu.
 * Les points sont statiques ; seule une poignée de points de surbrillance lit une shared value.
 */
export const PathTrail = memo(function PathTrail({
  dots,
  done,
  currentIndex,
  doneColor,
  todoColor,
  reduceMotion,
}: PathTrailProps) {
  const phase = useSharedValue(0);
  const waveDots = useMemo(() => {
    const from = Math.max(0, currentIndex - WAVE_SEGMENTS);
    return currentIndex > 0 ? dots.filter((d) => d.segment >= from && d.segment < currentIndex && done[d.segment]) : [];
  }, [dots, done, currentIndex]);
  const animate = !reduceMotion && waveDots.length > 0;

  useEffect(() => {
    if (!animate) {
      cancelAnimation(phase);
      phase.value = 0;
      return;
    }
    phase.value = withRepeat(
      withSequence(withTiming(0, { duration: 0 }), withTiming(WAVE_OVERSHOOT, { duration: WAVE_MS, easing: Easing.linear })),
      -1,
    );
    return () => cancelAnimation(phase);
  }, [animate, phase]);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {dots.map((d) => (
        <View
          key={`${d.segment}-${d.t}`}
          style={[
            styles.dot,
            { left: d.x - DOT_SIZE / 2, top: d.y - DOT_SIZE / 2, backgroundColor: done[d.segment] ? doneColor : todoColor },
          ]}
        />
      ))}
      {animate &&
        waveDots.map((d, i) => (
          <WaveDot key={`w-${d.segment}-${d.t}`} dot={d} u={waveDots.length > 1 ? i / (waveDots.length - 1) : 1} phase={phase} color={doneColor} />
        ))}
    </View>
  );
});

function WaveDot({ dot, u, phase, color }: { dot: PathDot; u: number; phase: SharedValue<number>; color: string }) {
  const anim = useAnimatedStyle(() => {
    const bump = Math.max(0, 1 - Math.abs(phase.value - u) / WAVE_WIDTH);
    return { opacity: bump * 0.55, transform: [{ scale: 1 + bump * 0.9 }] };
  });
  return <Animated.View style={[styles.dot, { left: dot.x - DOT_SIZE / 2, top: dot.y - DOT_SIZE / 2, backgroundColor: color }, anim]} />;
}

const styles = StyleSheet.create({
  dot: { position: "absolute", width: DOT_SIZE, height: DOT_SIZE, borderRadius: DOT_SIZE / 2 },
});
