import { Image } from "expo-image";
import { memo, useEffect, useState } from "react";
import { type LayoutChangeEvent, StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { useReduceMotion } from "../../hooks/useReduceMotion";
import { AQUARIUM_ITEMS, type AquariumItem } from "../../lib/puffy/aquarium";
import { usePuffy } from "../../store/puffyStore";
import type { ThemeId } from "../../theme/themes";
import { useTheme } from "../../theme/useTheme";
import { AQUARIUM_IMAGES, decorFor } from "./decor";

interface AquariumSceneProps {
  /** Puffy, posé au centre, entre les décors du fond et ceux de devant. */
  children?: React.ReactNode;
  /** Aquarium d'un autre joueur : ses objets et son thème (sinon ceux de l'utilisateur). */
  items?: readonly string[];
  themeId?: ThemeId;
}

/**
 * Bac de l'aquarium : fond du thème, décors posés au fond et poissons qui nagent doucement d'un bord à l'autre.
 * Purement décoratif pour VoiceOver (Puffy, au centre, reste accessible).
 */
export function AquariumScene({ children, items: shown, themeId }: AquariumSceneProps) {
  const theme = useTheme();
  const mine = usePuffy((s) => s.aquarium);
  const owned = shown ?? mine;
  const [box, setBox] = useState({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => setBox({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  const items = AQUARIUM_ITEMS.filter((i) => owned.includes(i.id) && AQUARIUM_IMAGES[i.id] !== undefined);
  const back = items.filter((i) => !i.front);
  const front = items.filter((i) => i.front);

  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout}>
      <Image source={decorFor(themeId ?? theme.id, theme.scheme)} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" accessibilityIgnoresInvertColors />
      {box.height > 0 && back.map((item) => <Placed key={item.id} item={item} box={box} />)}
      {children}
      {box.height > 0 && front.map((item) => <Placed key={item.id} item={item} box={box} />)}
    </View>
  );
}

const Placed = memo(function Placed({ item, box }: { item: AquariumItem; box: { width: number; height: number } }) {
  // Taille selon la plus petite dimension utile : le bac compact (large et bas) et le plein écran (haut et
  // étroit) gardent les mêmes proportions.
  const size = Math.max(24, Math.min(box.height, box.width * 0.8) * item.size);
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

/**
 * Poisson : apparaît au hasard par un bord, à une hauteur au hasard, traverse le bac en ondulant (parfois avec
 * un demi-tour), disparaît, puis revient plus tard. Visible sans bouger avec « Réduire les animations ».
 */
function Swimmer({ item, style, span }: { item: AquariumItem; style: { left: number; top: number; width: number; height: number }; span: number }) {
  const reduceMotion = useReduceMotion();
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const bob = useSharedValue(0);
  const opacity = useSharedValue(reduceMotion ? 1 : 0);
  const dir = useSharedValue(1);

  useEffect(() => {
    if (reduceMotion) {
      x.value = 0;
      y.value = 0;
      opacity.value = 1;
      return;
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    let alive = true;
    const ease = Easing.inOut(Easing.sin);
    // Positions relatives à la place de base du poisson (style.left / style.top).
    const edge = span / 2 + style.width;
    const trip = () => {
      if (!alive) return;
      const fromLeft = Math.random() < 0.5;
      const start = (fromLeft ? -edge : edge) - (style.left + style.width / 2 - span / 2);
      const end = (fromLeft ? edge : -edge) - (style.left + style.width / 2 - span / 2);
      const turnBack = Math.random() < 0.3;
      const duration = 6000 + Math.random() * 6000;
      x.value = start;
      y.value = (Math.random() - 0.5) * style.height * 2;
      dir.value = fromLeft ? 1 : -1;
      opacity.value = withTiming(1, { duration: 700 });
      if (turnBack) {
        // Avance jusqu'au milieu, se retourne, repart d'où il vient.
        const middle = start + (end - start) * (0.35 + Math.random() * 0.3);
        x.value = withTiming(middle, { duration: duration * 0.5, easing: ease });
        timer = setTimeout(() => {
          if (!alive) return;
          dir.value = -dir.value;
          x.value = withTiming(start, { duration: duration * 0.5, easing: ease });
          timer = setTimeout(rest, duration * 0.5);
        }, duration * 0.5 + 250);
      } else {
        x.value = withTiming(end, { duration, easing: ease });
        timer = setTimeout(rest, duration);
      }
    };
    const rest = () => {
      if (!alive) return;
      opacity.value = withTiming(0, { duration: 500 });
      // Absent quelques secondes : l'aquarium ne paraît jamais « en boucle ».
      timer = setTimeout(trip, 2000 + Math.random() * 9000);
    };
    bob.value = withRepeat(withSequence(withTiming(-4, { duration: 1300, easing: ease }), withTiming(4, { duration: 1300, easing: ease })), -1, true);
    timer = setTimeout(trip, Math.random() * 4000);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      [x, y, bob, opacity].forEach((v) => cancelAnimation(v));
    };
  }, [reduceMotion, span, style.left, style.width, style.height, x, y, bob, opacity, dir]);

  // L'image regarde vers la droite : retournée quand le poisson nage vers la gauche.
  const anim = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: x.value }, { translateY: y.value + bob.value }, { scaleX: dir.value }],
  }));

  return (
    <Animated.View pointerEvents="none" style={[style, anim]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Image source={AQUARIUM_IMAGES[item.id]} style={styles.fill} contentFit="contain" />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fill: { width: "100%", height: "100%" },
});
