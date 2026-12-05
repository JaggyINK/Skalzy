import { Image } from "expo-image";
import { useEffect } from "react";
import { type StyleProp, View, type ViewStyle } from "react-native";
import Animated, {
  cancelAnimation,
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
import { getOutfitImage, getPuffy, POSE_MOTION_TARGET, poseMotion, type PuffyPose } from "../mascot/getPuffy";
import { useProgress } from "../store/progressStore";
import { getTheme, type ThemeId } from "../theme/themes";
import { useTheme } from "../theme/useTheme";
import { AquariumBubbles } from "./AquariumBubbles";
import { useEvolutionStage } from "../hooks/useEvolution";
import { EVOLUTIONS, type EvolutionStage } from "../lib/puffy/evolution";
import { getEvolutionImage } from "../mascot/evolutionImages";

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
  /** Skin porté : par défaut celui choisi dans la garde-robe ; null = aucun. */
  outfit?: OutfitId | null;
  /** Bulles d'aquarium autour de Puffy (par défaut : grand Puffy qui flotte). */
  bubbles?: boolean;
  /** Forme évoluée (profil d'un autre joueur) ; par défaut celle de l'utilisateur. */
  stage?: EvolutionStage;
}

/** En dessous, Puffy est une icône (listes, en-têtes) : pas de bulles. */
const BUBBLES_MIN_SIZE = 110;

/**
 * Puffy le poisson-globe, à la couleur du thème : flotte, respire et rebondit quand il réagit.
 * Avec un skin (une seule image, de face), la pose passe par une animation : bravo et fête sautent,
 * oups secoue, réfléchit s'incline, gonfle grossit, dégonfle rétrécit. « Réduire les animations » :
 * rien ne bouge (seule la taille finale de gonfle / dégonfle est appliquée, sans mouvement).
 */
export function Puffy({ size: baseSize = 160, pose = "base", theme, float = true, reactKey, style, accessibilityLabel, outfit, bubbles, stage }: PuffyProps) {
  const current = useTheme();
  const equipped = useProgress((s) => s.equippedOutfit);
  const ownStage = useEvolutionStage();
  const worn = outfit === undefined ? equipped : outfit;
  const themeId = theme ?? current.id;
  // Une tenue portée s'affiche sur le Puffy de départ ; sinon, sa forme évoluée (plus grande à chaque forme).
  const dressed = getOutfitImage(themeId, worn);
  const form = stage ?? ownStage;
  const evolved = dressed ? null : getEvolutionImage(themeId, form);
  const single = dressed ?? evolved;
  // Petits Puffy (avatars, vignettes, pastilles) : taille fixe, sinon ils débordent de leur case.
  const size = evolved && baseSize >= 90 ? Math.round(baseSize * EVOLUTIONS[form].scale) : baseSize;
  const motion = single ? poseMotion(pose) : "none";
  const reduceMotion = useReduceMotion();
  const offset = useSharedValue(0);
  const breath = useSharedValue(1);
  const bounce = useSharedValue(1);
  const shiftX = useSharedValue(0);
  const shiftY = useSharedValue(0);
  const tilt = useSharedValue(0);
  const poseScale = useSharedValue(1);
  const fade = useSharedValue(1);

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

  // Pose exprimée par le mouvement (Puffy habillé). Rejouée à chaque réaction (reactKey).
  useEffect(() => {
    [shiftX, shiftY, tilt, poseScale, fade].forEach((v) => cancelAnimation(v));
    const target = POSE_MOTION_TARGET[motion];
    if (reduceMotion) {
      shiftX.value = 0;
      shiftY.value = 0;
      tilt.value = 0;
      poseScale.value = target.scale;
      fade.value = target.opacity;
      return;
    }
    const ease = Easing.inOut(Easing.sin);
    shiftX.value = withTiming(0, { duration: 120 });
    shiftY.value = withTiming(0, { duration: 120 });
    tilt.value = withTiming(0, { duration: 200 });
    poseScale.value = withSpring(target.scale, { damping: 10, stiffness: 140 });
    fade.value = withTiming(target.opacity, { duration: 500 });
    switch (motion) {
      case "jump":
        shiftY.value = withRepeat(
          withSequence(
            withTiming(-size * 0.16, { duration: 200, easing: Easing.out(Easing.quad) }),
            withSpring(0, { damping: 7, stiffness: 320 }),
          ),
          2,
        );
        break;
      case "shake": {
        const d = size * 0.05;
        shiftX.value = withSequence(
          withTiming(-d, { duration: 60 }),
          withRepeat(withSequence(withTiming(d, { duration: 90 }), withTiming(-d, { duration: 90 })), 3),
          withTiming(0, { duration: 70 }),
        );
        break;
      }
      case "tilt":
        tilt.value = withSequence(
          withTiming(-10, { duration: 900, easing: ease }),
          withRepeat(withSequence(withTiming(-4, { duration: 1500, easing: ease }), withTiming(-10, { duration: 1500, easing: ease })), -1),
        );
        break;
      default:
        break;
    }
  }, [motion, reduceMotion, reactKey, size, shiftX, shiftY, tilt, poseScale, fade]);

  const anim = useAnimatedStyle(() => ({
    opacity: fade.value,
    transform: [
      { translateX: shiftX.value },
      { translateY: offset.value + shiftY.value },
      { rotate: `${tilt.value}deg` },
      { scale: breath.value * bounce.value * poseScale.value },
    ],
  }));

  const showBubbles = (bubbles ?? (float && size >= BUBBLES_MIN_SIZE)) && !reduceMotion;
  const bubbleColors = getTheme(themeId, current.scheme).colors;

  const body = (
    <Animated.View
      style={[{ width: size, height: size }, anim, showBubbles ? null : style]}
      accessible={!!accessibilityLabel}
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel}
      accessibilityElementsHidden={!accessibilityLabel}
      importantForAccessibility={accessibilityLabel ? "yes" : "no-hide-descendants"}
    >
      <Image
        source={single ?? getPuffy(themeId, pose)}
        style={{ width: size, height: size }}
        contentFit="contain"
        // Habillé : même image pour toutes les poses (aucun fondu, donc aucun clignotement).
        transition={single ? 0 : 150}
      />
    </Animated.View>
  );
  if (!showBubbles) return body;
  // Bulles dans un calque fixe : elles montent dans « l'eau », sans suivre le flottement de Puffy.
  return (
    <View style={[{ width: size, height: size }, style]}>
      <AquariumBubbles size={size} stroke={bubbleColors.primary} fill={bubbleColors.tint} />
      {body}
    </View>
  );
}
