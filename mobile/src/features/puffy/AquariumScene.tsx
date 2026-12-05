import { Image } from "expo-image";
import { memo, useEffect, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { useReduceMotion } from "../../hooks/useReduceMotion";
import { AQUARIUM_ITEMS, type AquariumItem } from "../../lib/puffy/aquarium";
import { usePuffy } from "../../store/puffyStore";
import { useTheme } from "../../theme/useTheme";
import { AQUARIUM_IMAGES, decorFor } from "./decor";

interface AquariumSceneProps {
  /** Puffy, posé au centre, entre les décors du fond et ceux de devant. */
  children?: React.ReactNode;
}

/**
 * Bac de l'aquarium : fond du thème, décors posés au fond et poissons qui nagent doucement d'un bord à l'autre.
 * Purement décoratif pour VoiceOver (Puffy, au centre, reste accessible).
 */
export function AquariumScene({ children }: AquariumSceneProps) {
  const theme = useTheme();
  const owned = usePuffy((s) => s.aquarium);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  const items = AQUARIUM_ITEMS.filter((i) => owned.includes(i.id) && AQUARIUM_IMAGES[i.id] !== undefined);
  const back = items.filter((i) => !i.front);
  const front = items.filter((i) => i.front);

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Image source={decorFor(theme.id, theme.scheme)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" accessibilityIgnoresInvertColors />
      {box.height > 0 && back.map((item) => <Placed key={item.id} item={item} box={box} />)}
      {children}
      {box.height > 0 && front.map((item) => <Placed key={item.id} item={item} box={box} />)}
    </View>
  );
}

const Placed = memo(function Placed({ item, box }: { item: AquariumItem; box: { width: number; height: number } }) {
  const size = Math.max(24, box.height * item.size);
  const left = box.width * item.x - size / 2;
  const top = box.height * item.y - size / 2;
  const style = { position: "absolute" as const, left, top, width: size, height: size };
  if (item.kind === "fish") return <Swimmer item={item} style={style} span={box.width} />;
  return (
    <View pointerEvents="none" style={style} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={AQUARIUM_IMAGES[item.id]} style={styles.fill} contentFit="contain" />
    </View>
  );
});

/** Poisson : traverse lentement le bac, se retourne au bord, ondule un peu. Immobile avec « Réduire les animations ». */
function Swimmer({ item, style, span }: { item: AquariumItem; style: { left: number; top: number; width: number; height: number }; span: number }) {
  const reduceMotion = useReduceMotion();
  const x = useSharedValue(0);
  const bob = useSharedValue(0);
  const distance = Math.max(0, span * 0.35);
  const duration = 7000 + (item.cost % 7) * 900;

  useEffect(() => {
    if (reduceMotion) {
      x.value = 0;
      bob.value = 0;
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    x.value = withRepeat(withSequence(withTiming(distance, { duration, easing: ease }), withTiming(-distance, { duration: duration * 2, easing: ease }), withTiming(0, { duration, easing: ease })), -1);
    bob.value = withRepeat(withSequence(withTiming(-4, { duration: 1300, easing: ease }), withTiming(4, { duration: 1300, easing: ease })), -1, true);
    return () => {
      cancelAnimation(x);
      cancelAnimation(bob);
    };
  }, [reduceMotion, distance, duration, x, bob]);

  // Regarde dans le sens de la nage : l'image est dessinée vers la droite.
  const prev = useSharedValue(0);
  const dir = useSharedValue(1);
  const anim = useAnimatedStyle(() => {
    if (x.value > prev.value + 0.01) dir.value = 1;
    else if (x.value < prev.value - 0.01) dir.value = -1;
    prev.value = x.value;
    return { transform: [{ translateX: x.value }, { translateY: bob.value }, { scaleX: dir.value }] };
  });

  return (
    <Animated.View pointerEvents="none" style={[style, anim]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={AQUARIUM_IMAGES[item.id]} style={styles.fill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
});
