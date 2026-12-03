import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from "react-native-reanimated";

import { Pressable3D } from "../../components/Pressable3D";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import type { NodeStatus } from "../../lib/progression";
import { FONT_SCALE, fonts } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface PathNodeViewProps {
  icon: string;
  title: string;
  subtitle?: string;
  kind: "lesson" | "game" | "quiz";
  status: NodeStatus;
  current: boolean;
  offsetX: number;
  onPress: () => void;
}

const STATUS_LABEL: Record<NodeStatus, string> = { locked: "verrouillé", available: "à faire", completed: "terminé" };

/** Nœud du chemin d'un module : leçon (rond), jeu (carré arrondi), quiz (trophée). */
export const PathNodeView = memo(function PathNodeView({
  icon,
  title,
  subtitle,
  kind,
  status,
  current,
  offsetX,
  onPress,
}: PathNodeViewProps) {
  const c = useColors();
  const size = current ? 84 : 72;
  const locked = status === "locked";
  const isGame = kind === "game";

  const face = locked ? c.surface : status === "completed" ? c.progress : isGame ? c.xp : c.primary;
  const edge = locked ? c.line : status === "completed" ? c.progressDark : isGame ? c.xpDark : c.primaryDark;
  const iconColor = locked ? c.muted : status === "completed" ? c.onProgress : isGame ? c.onXp : c.onPrimary;

  return (
    <View style={[styles.wrap, { transform: [{ translateX: offsetX }] }]}>
      {current && <StartBubble label={isGame ? "JOUER" : "COMMENCER"} />}
      <Pressable3D
        accessibilityRole="button"
        accessibilityLabel={`${kind === "game" ? "Mini-jeu" : kind === "quiz" ? "Quiz final" : "Leçon"} : ${title}, ${STATUS_LABEL[status]}`}
        accessibilityState={{ disabled: locked }}
        disabled={locked}
        onPress={onPress}
        face={face}
        edge={edge}
        depth={6}
        borderRadius={isGame ? 24 : size / 2}
        faceStyle={[styles.node, { width: size, height: size }]}
      >
        <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={[styles.icon, { color: iconColor, opacity: locked ? 0.5 : 1 }]}>{locked ? "🔒" : icon}</Txt>
      </Pressable3D>
      <Txt variant="caption" center numberOfLines={2} style={styles.title} muted={locked}>
        {title}
      </Txt>
      {!!subtitle && (
        <Txt variant="label" center color={isGame ? c.accent : c.muted} style={styles.subtitle}>
          {subtitle}
        </Txt>
      )}
    </View>
  );
});

function StartBubble({ label }: { label: string }) {
  const c = useColors();
  const reduce = useReduceMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    y.value = withRepeat(withSequence(withTiming(-5, { duration: 700 }), withTiming(0, { duration: 700 })), -1);
  }, [reduce, y]);
  const anim = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));
  return (
    <Animated.View
      style={[styles.bubble, { backgroundColor: c.bg, borderColor: c.line }, anim]}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      <Txt style={[styles.bubbleText, { color: c.accent }]}>{label}</Txt>
      <View style={[styles.bubbleArrow, { backgroundColor: c.bg, borderColor: c.line }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: "center", width: 170, gap: 6 },
  node: { alignItems: "center", justifyContent: "center" },
  icon: { fontFamily: fonts.black, fontSize: 28, lineHeight: 36 },
  title: { maxWidth: 170 },
  subtitle: { fontSize: 11, marginTop: -4 },
  bubble: { borderWidth: 2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, marginBottom: 6, alignItems: "center" },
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
