import { memo, useEffect, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";

import { useReduceMotion } from "../hooks/useReduceMotion";
import { useColors } from "../theme/useTheme";

interface ConfettiProps {
  count?: number;
  /** Change la clé pour relancer une salve. */
  burstKey?: number | string;
}

interface Piece {
  x: number;
  drift: number;
  delay: number;
  duration: number;
  size: number;
  spin: number;
  color: string;
  round: boolean;
}

/** Salve de confettis (thread UI). Désactivée si « Réduire les animations » est actif. */
export const Confetti = memo(function Confetti({ count = 36, burstKey = 0 }: ConfettiProps) {
  const reduce = useReduceMotion();
  const c = useColors();
  const { width, height } = useWindowDimensions();

  const pieces = useMemo<Piece[]>(() => {
    const palette = [c.primary, c.progress, c.xp, c.streak, c.heart, c.accent];
    return Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      drift: (Math.random() - 0.5) * 120,
      delay: Math.random() * 350,
      duration: 1600 + Math.random() * 1200,
      size: 6 + Math.random() * 7,
      spin: (Math.random() - 0.5) * 900,
      color: palette[i % palette.length],
      round: Math.random() > 0.6,
    }));
    // burstKey : nouvelle salve = nouveaux tirages.
  }, [count, width, burstKey, c.primary]);

  if (reduce) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants">
      {pieces.map((piece, i) => (
        <ConfettiPiece key={`${burstKey}-${i}`} piece={piece} height={height} />
      ))}
    </View>
  );
});

function ConfettiPiece({ piece, height }: { piece: Piece; height: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(piece.delay, withTiming(1, { duration: piece.duration, easing: Easing.in(Easing.quad) }));
  }, [piece, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [
      { translateX: piece.x + piece.drift * t.value },
      { translateY: -40 + (height + 80) * t.value },
      { rotate: `${piece.spin * t.value}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        styles.piece,
        {
          width: piece.size,
          height: piece.round ? piece.size : piece.size * 1.6,
          borderRadius: piece.round ? piece.size / 2 : 2,
          backgroundColor: piece.color,
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  piece: { position: "absolute", top: 0, left: 0 },
});
