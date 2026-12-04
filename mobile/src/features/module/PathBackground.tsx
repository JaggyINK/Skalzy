import { Image } from "expo-image";
import { memo, useEffect, useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { SHINE } from "../../theme/themes";
import { useColors, useColorSchemeSetting } from "../../theme/useTheme";
import { seeded, withAlpha } from "./pathGeometry";

/** Parallaxe de l'illustration : fraction du défilement appliquée (plus lent que le contenu). */
const PARALLAX = 0.22;
const BUBBLE_COUNT = 12;
const BUBBLE_MIN_MS = 9000;
const BUBBLE_MAX_MS = 17000;

interface Bubble {
  x: number;
  size: number;
  duration: number;
  /** Décalage de phase initial (0..1) : les bulles ne partent pas toutes du bas. */
  offset: number;
  sway: number;
}

interface PathBackgroundProps {
  image?: number;
  scrollY: SharedValue<number>;
  reduceMotion: boolean;
}

/**
 * Fond vivant de l'écran de module, fixe derrière le défilement : l'illustration du module
 * en grand (faible opacité, parallaxe) et des bulles qui montent en boucle.
 * Décoratif : non interactif et masqué pour VoiceOver.
 */
export const PathBackground = memo(function PathBackground({ image, scrollY, reduceMotion }: PathBackgroundProps) {
  const { width, height } = useWindowDimensions();
  const scheme = useColorSchemeSetting();
  const bubbles = useMemo<Bubble[]>(() => {
    const rand = seeded(42);
    return Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
      // Réparties en bandes pour couvrir toute la largeur.
      x: ((i + rand() * 0.8) / BUBBLE_COUNT) * width,
      size: 6 + Math.round(rand() * 16),
      duration: BUBBLE_MIN_MS + rand() * (BUBBLE_MAX_MS - BUBBLE_MIN_MS),
      offset: rand(),
      sway: 4 + rand() * 10,
    }));
  }, [width]);

  const art = Math.min(width * 0.95, 420);
  const parallax = useAnimatedStyle(() => ({
    transform: [{ translateY: reduceMotion ? 0 : -Math.max(0, scrollY.value) * PARALLAX }, { rotate: "-8deg" }],
  }));

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {image !== undefined && (
        <Animated.View style={[styles.art, { width: art, height: art, top: height * 0.34, right: -art * 0.3 }, parallax]}>
          <Image source={image} style={[styles.fill, { opacity: scheme === "dark" ? 0.06 : 0.08 }]} contentFit="contain" />
        </Animated.View>
      )}
      {bubbles.map((b, i) => (
        <RisingBubble key={i} bubble={b} travel={height} reduceMotion={reduceMotion} />
      ))}
    </View>
  );
});

function RisingBubble({ bubble, travel, reduceMotion }: { bubble: Bubble; travel: number; reduceMotion: boolean }) {
  const c = useColors();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) {
      cancelAnimation(p);
      p.value = 0;
      return;
    }
    p.value = withRepeat(withTiming(1, { duration: bubble.duration, easing: Easing.linear }), -1, false);
    return () => cancelAnimation(p);
  }, [reduceMotion, bubble.duration, p]);

  const { offset, sway, size } = bubble;
  const anim = useAnimatedStyle(() => {
    const q = (p.value + offset) % 1;
    const fade = Math.min(1, q / 0.12, (1 - q) / 0.2);
    return {
      opacity: fade * 0.9,
      transform: [
        { translateY: travel * (1 - q) - size },
        { translateX: Math.sin(q * Math.PI * 4 + offset * 6) * sway },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.bubble,
        {
          left: bubble.x,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: withAlpha(c.primary, 0.4),
          backgroundColor: withAlpha(c.primary, 0.08),
        },
        anim,
      ]}
    >
      {size > 10 && <View style={[styles.glint, { width: size * 0.28, height: size * 0.28, borderRadius: size }]} />}
    </Animated.View>
  );
}

/** Taches de teinte douces, posées derrière le chemin (elles défilent avec lui). */
export const PathBlobs = memo(function PathBlobs({ width, height }: { width: number; height: number }) {
  const c = useColors();
  const blobs = useMemo(() => {
    const rand = seeded(7);
    const count = Math.max(2, Math.round(height / 300));
    return Array.from({ length: count }, (_, i) => {
      const size = 150 + rand() * 90;
      const left = i % 2 === 0;
      return {
        key: i,
        size,
        top: (i + 0.2 + rand() * 0.5) * (height / count) - size / 2,
        x: left ? -size * (0.35 + rand() * 0.2) : width - size * (0.6 - rand() * 0.2),
        radii: [0.5 + rand() * 0.2, 0.35 + rand() * 0.2, 0.5 + rand() * 0.15, 0.4 + rand() * 0.2].map((r) => r * size),
      };
    });
  }, [width, height]);
  if (width === 0 || height === 0) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {blobs.map((b) => (
        <View
          key={b.key}
          style={[
            styles.blob,
            {
              top: b.top,
              left: b.x,
              width: b.size,
              height: b.size * 0.82,
              backgroundColor: c.tint,
              borderTopLeftRadius: b.radii[0],
              borderTopRightRadius: b.radii[1],
              borderBottomRightRadius: b.radii[2],
              borderBottomLeftRadius: b.radii[3],
            },
          ]}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  art: { position: "absolute" },
  fill: { width: "100%", height: "100%" },
  bubble: { position: "absolute", top: 0, borderWidth: 1.5 },
  glint: { position: "absolute", top: "18%", left: "20%", backgroundColor: SHINE },
  blob: { position: "absolute" },
});
