import * as Haptics from "expo-haptics";
import { memo, useCallback } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

import { Icon } from "../../components/Icon";
import { ProgressBar } from "../../components/ProgressBar";
import { Txt } from "../../components/Txt";
import type { Goal } from "../../lib/goals";
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface GoalCardProps {
  goal: Goal;
  done: number;
  total: number;
  reduceMotion: boolean;
  onPress: (id: string) => void;
}

const PRESS_SPRING = { damping: 15, stiffness: 320, mass: 0.6 } as const;

/** Carte d'objectif de la grille Explorer : grande icône 3D, titre, sous-titre, mini-progression. */
export const GoalCard = memo(function GoalCard({ goal, done, total, reduceMotion, onPress }: GoalCardProps) {
  const c = useColors();
  const accent = c[goal.accent];
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const finished = done === total;

  const pressIn = useCallback(() => {
    if (!reduceMotion) scale.set(withSpring(1.035, PRESS_SPRING));
  }, [reduceMotion, scale]);
  const pressOut = useCallback(() => {
    if (!reduceMotion) scale.set(withSpring(1, PRESS_SPRING));
  }, [reduceMotion, scale]);
  const press = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress(goal.id);
  }, [goal.id, onPress]);

  return (
    <Animated.View style={[styles.flex, anim]}>
      <Pressable
        onPressIn={pressIn}
        onPressOut={pressOut}
        onPress={press}
        accessibilityRole="button"
        accessibilityLabel={`${goal.title}. ${goal.subtitle} ${done} leçon${done > 1 ? "s" : ""} sur ${total} faite${done > 1 ? "s" : ""}.`}
        accessibilityHint="Ouvre l'objectif et ses leçons"
        style={[styles.card, { backgroundColor: c.surface, borderColor: finished ? accent : c.line }]}
      >
        <View style={[styles.disc, { backgroundColor: `${accent}26` }]}>
          <Icon name={goal.icon} size={52} />
        </View>
        <Txt variant="bodyBold" style={styles.title}>
          {goal.title}
        </Txt>
        <Txt variant="caption" muted style={styles.subtitle}>
          {goal.subtitle}
        </Txt>
        <View style={styles.progress}>
          <Txt variant="caption" muted style={styles.count} maxFontSizeMultiplier={FONT_SCALE.compact}>
            {finished ? "Terminé" : `${done}/${total} leçons`}
          </Txt>
          <View style={styles.bar}>
            <ProgressBar value={total ? done / total : 0} height={6} color={accent} accessibilityLabel={`${done} sur ${total}`} />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { flex: 1, borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: space.xs },
  disc: { width: 72, height: 72, borderRadius: 36, alignItems: "center", justifyContent: "center", marginBottom: space.xs },
  title: { fontSize: 16, lineHeight: 21 },
  subtitle: { flexGrow: 1 },
  progress: { gap: 4, marginTop: space.xs },
  bar: { flexDirection: "row" },
  count: { fontSize: 12, lineHeight: 16 },
});
