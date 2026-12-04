import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { Pressable3D } from "../../components/Pressable3D";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import type { NodeStatus } from "../../lib/progression";
import { SHINE } from "../../theme/themes";
import { FONT_SCALE, fonts } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { NODE_BLOCK_WIDTH, withAlpha } from "./pathGeometry";
import { Icon, type IconName } from "../../components/Icon";

interface PathNodeViewProps {
  /** Icône 3D du nœud (coche, mini-jeu, trophée)… */
  icon?: IconName;
  /** … ou numéro de la leçon. */
  label?: string;
  title: string;
  subtitle?: string;
  kind: "lesson" | "game" | "quiz";
  status: NodeStatus;
  current: boolean;
  offsetX: number;
  onPress: () => void;
}

const STATUS_LABEL: Record<NodeStatus, string> = { locked: "verrouillé", available: "à faire", completed: "terminé" };

/** Animations du nœud en cours. */
const PULSE_MS = 1600;
const PULSE_SCALE = 1.32;
const BUBBLE_FLOAT_MS = 700;
const NODE_DEPTH = 6;
const PUFFY_SIZE = 68;

const SIZE: Record<PathNodeViewProps["kind"], number> = { lesson: 72, game: 70, quiz: 88 };
const CURRENT_BONUS = 10;

/**
 * Nœud du chemin d'un module : leçon (rond), mini-jeu (carré arrondi avec pastille manette),
 * quiz final (gros trophée doré). Le nœud en cours pulse et Puffy flotte à côté.
 */
export const PathNodeView = memo(function PathNodeView({
  icon,
  label,
  title,
  subtitle,
  kind,
  status,
  current,
  offsetX,
  onPress,
}: PathNodeViewProps) {
  const c = useColors();
  const size = SIZE[kind] + (current ? CURRENT_BONUS : 0);
  const locked = status === "locked";
  const done = status === "completed";
  const isGame = kind === "game";
  const isQuiz = kind === "quiz";
  const corner = isGame ? 22 : size / 2;

  const face = locked ? c.surface : done ? c.progress : isGame || isQuiz ? c.xp : c.primary;
  const edge = locked ? c.line : done ? c.progressDark : isGame || isQuiz ? c.xpDark : c.primaryDark;
  const iconColor = locked ? c.muted : done ? c.onProgress : isGame || isQuiz ? c.onXp : c.onPrimary;
  // Puffy se pose du côté du centre de l'écran, pour ne jamais sortir du cadre.
  const puffyLeft = offsetX > 0;

  return (
    <View style={[styles.wrap, { transform: [{ translateX: offsetX }] }]}>
      {current && <StartBubble label={isGame ? "JOUER" : isQuiz ? "DÉFI FINAL" : "COMMENCER"} />}
      <View style={{ width: size, height: size + NODE_DEPTH }}>
        {isQuiz && (
          <View
            pointerEvents="none"
            style={[
              styles.halo,
              { width: size + 28, height: size + 28, borderRadius: (size + 28) / 2, backgroundColor: withAlpha(c.xp, locked ? 0.1 : 0.2) },
            ]}
          />
        )}
        {current && <PulseRing size={size} corner={corner} color={isGame || isQuiz ? c.xp : c.primary} />}
        <Pressable3D
          accessibilityRole="button"
          accessibilityLabel={`${isGame ? "Mini-jeu" : isQuiz ? "Quiz final" : "Leçon"} : ${title}, ${STATUS_LABEL[status]}`}
          accessibilityState={{ disabled: locked }}
          disabled={locked}
          onPress={onPress}
          face={face}
          edge={edge}
          depth={NODE_DEPTH}
          borderRadius={corner}
          faceStyle={[styles.node, { width: size, height: size }]}
        >
          {!locked && <View pointerEvents="none" style={[styles.shine, { borderRadius: size, width: size * 0.42, left: size * 0.18 }]} />}
          {icon ? (
            <Icon name={icon} size={Math.round(size * (isQuiz ? 0.6 : 0.56))} style={locked ? styles.locked : undefined} />
          ) : (
            <Txt
              maxFontSizeMultiplier={FONT_SCALE.badge}
              style={[styles.icon, { color: iconColor, opacity: locked ? 0.45 : 1 }]}
            >
              {label}
            </Txt>
          )}
        </Pressable3D>
        {isGame && <Corner icon="controller" color={locked ? c.surface : c.bg} border={locked ? c.line : c.xpDark} side="left" />}
        {locked ? (
          <Corner icon="lock" color={c.bg} border={c.line} side="right" />
        ) : (
          done && kind !== "lesson" && <Corner icon="check" color={c.bg} border={c.progressDark} side="right" />
        )}
        {current && (
          <View
            pointerEvents="none"
            style={[styles.puffy, { top: (size - PUFFY_SIZE) / 2 - 4 }, puffyLeft ? { right: size + 6 } : { left: size + 6 }]}
          >
            <Puffy size={PUFFY_SIZE} />
          </View>
        )}
      </View>
      <Txt variant="caption" center numberOfLines={2} style={[styles.title, !locked && styles.titleActive]} muted={locked}>
        {title}
      </Txt>
      {!!subtitle && (
        <Txt variant="label" center color={isGame || isQuiz ? c.accent : c.muted} style={styles.subtitle}>
          {subtitle}
        </Txt>
      )}
    </View>
  );
});

/** Petite pastille posée en coin du nœud (cadenas, manette, coche). */
function Corner({ icon, color, border, side }: { icon: IconName; color: string; border: string; side: "left" | "right" }) {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={[styles.corner, { backgroundColor: color, borderColor: border }, side === "left" ? { left: -6 } : { right: -6 }]}
    >
      <Icon name={icon} size={20} />
    </View>
  );
}

/** Anneau qui s'élargit en s'effaçant autour du nœud en cours (statique si « Réduire les animations »). */
function PulseRing({ size, corner, color }: { size: number; corner: number; color: string }) {
  const reduce = useReduceMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (reduce) {
      cancelAnimation(p);
      p.value = 0;
      return;
    }
    p.value = withRepeat(withTiming(1, { duration: PULSE_MS, easing: Easing.out(Easing.quad) }), -1, false);
    return () => cancelAnimation(p);
  }, [reduce, p]);
  const anim = useAnimatedStyle(() => ({
    opacity: reduce ? 0.5 : 0.6 * (1 - p.value),
    transform: [{ scale: 1 + (PULSE_SCALE - 1) * p.value }],
  }));
  const pad = 7;
  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ring,
        {
          top: -pad,
          left: -pad,
          width: size + pad * 2,
          height: size + pad * 2,
          borderRadius: corner + pad,
          borderColor: color,
        },
        anim,
      ]}
    />
  );
}

function StartBubble({ label }: { label: string }) {
  const c = useColors();
  const reduce = useReduceMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    y.value = withRepeat(
      withSequence(withTiming(-5, { duration: BUBBLE_FLOAT_MS }), withTiming(0, { duration: BUBBLE_FLOAT_MS })),
      -1,
    );
    return () => cancelAnimation(y);
  }, [reduce, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View
      style={[styles.bubble, { backgroundColor: c.bg, borderColor: c.line }, anim]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Txt maxFontSizeMultiplier={FONT_SCALE.compact} style={[styles.bubbleText, { color: c.accent }]}>
        {label}
      </Txt>
      <View style={[styles.bubbleArrow, { backgroundColor: c.bg, borderColor: c.line }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", width: NODE_BLOCK_WIDTH, gap: 6 },
  node: { alignItems: "center", justifyContent: "center", overflow: "hidden" },
  icon: { fontFamily: fonts.black, fontSize: 28, lineHeight: 36 },
  locked: { opacity: 0.45 },
  shine: { position: "absolute", top: 8, height: 7, backgroundColor: SHINE },
  halo: { position: "absolute", top: -14, left: -14 },
  ring: { position: "absolute", borderWidth: 3 },
  corner: {
    position: "absolute",
    top: -4,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  puffy: { position: "absolute" },
  title: { maxWidth: NODE_BLOCK_WIDTH, marginTop: 2 },
  titleActive: { fontFamily: fonts.bold },
  subtitle: { fontSize: 11, marginTop: -4 },
  bubble: { borderWidth: 2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 8, alignItems: "center" },
  bubbleText: { fontFamily: fonts.black, fontSize: 14, letterSpacing: 0.6 },
  bubbleArrow: {
    position: "absolute",
    bottom: -7,
    width: 12,
    height: 12,
    borderRightWidth: 2,
    borderBottomWidth: 2,
    transform: [{ rotate: "45deg" }],
  },
});
