import { Image } from "expo-image";
import { useEffect } from "react";
import { type StyleProp, type ViewStyle } from "react-native";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";

import { useReduceMotion } from "../hooks/useReduceMotion";
import type { OutfitId } from "../lib/motivation/shop";
import { getPuffy, type PuffyPose } from "../mascot/getPuffy";
import { useProgress } from "../store/progressStore";
import type { ThemeId } from "../theme/themes";
import { useTheme } from "../theme/useTheme";
import { PuffyOutfit } from "./PuffyOutfit";

interface PuffyProps {
  size?: number;
  pose?: PuffyPose;
  /** Force un thème (ex. grille de choix du thème) ; sinon thème courant. */
  theme?: ThemeId;
  /** Flotte doucement (idle). */
  float?: boolean;
  /** Change la valeur pour déclencher un rebond (réaction). */
  reactKey?: number | string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  /** Tenue portée : par défaut celle choisie dans la boutique ; null = aucune. */
  outfit?: OutfitId | null;
}

/** Puffy le poisson-globe, à la couleur du thème : flotte, respire et rebondit quand il réagit. */
export function Puffy({ size = 160, pose = "base", theme, float = true, reactKey, style, accessibilityLabel, outfit }: PuffyProps) {
  const current = useTheme();
  const equipped = useProgress((s) => s.equippedOutfit);
  const worn = outfit === undefined ? equipped : outfit;
  const reduceMotion = useReduceMotion();
  const offset = useSharedValue(0);
  const breath = useSharedValue(1);
  const bounce = useSharedValue(1);

  useEffect(() => {
    if (!float || reduceMotion) {
      offset.value = withTiming(0);
      breath.value = withTiming(1);
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    offset.value = withRepeat(
      withSequence(withTiming(-size * 0.04, { duration: 1400, easing: ease }), withTiming(0, { duration: 1400, easing: ease })),
      -1,
    );
    breath.value = withRepeat(
      withSequence(withTiming(1.03, { duration: 1900, easing: ease }), withTiming(1, { duration: 1900, easing: ease })),
      -1,
    );
  }, [float, reduceMotion, offset, breath, size]);

  useEffect(() => {
    if (reactKey === undefined || reduceMotion) return;
    bounce.value = withSequence(
      withTiming(0.88, { duration: 90 }),
      withSpring(1.12, { damping: 5, stiffness: 260 }),
      withSpring(1, { damping: 9, stiffness: 180 }),
    );
  }, [reactKey, reduceMotion, bounce]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: offset.value }, { scale: breath.value * bounce.value }],
  }));

  return (
    <Animated.View
      style={[{ width: size, height: size }, anim, style]}
      accessible={!!accessibilityLabel}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? "yes" : "no-hide-descendants"}
    >
      <Image
        source={getPuffy(theme ?? current.id, pose)}
        style={{ width: size, height: size }}
        contentFit="contain"
        transition={150}
      />
      {worn && <PuffyOutfit outfit={worn} pose={pose} size={size} />}
    </Animated.View>
  );
}
