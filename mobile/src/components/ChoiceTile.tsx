import * as Haptics from "expo-haptics";
import { memo, type ReactNode, useCallback } from "react";
import { type AccessibilityActionEvent, type AccessibilityActionInfo, type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { HIT, radius } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Pressable3D } from "./Pressable3D";
import { Txt } from "./Txt";
import { playSound } from "../services/sounds";

export type TileState = "idle" | "selected" | "correct" | "wrong" | "dimmed";

interface ChoiceTileProps {
  label?: string;
  children?: ReactNode;
  state?: TileState;
  onPress?: () => void;
  disabled?: boolean;
  center?: boolean;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Actions VoiceOver personnalisées (ex. monter / descendre). */
  accessibilityActions?: readonly AccessibilityActionInfo[];
  onAccessibilityAction?: (event: AccessibilityActionEvent) => void;
}

/** Tuile de réponse sélectionnable, avec bordure basse « 3D ». */
export const ChoiceTile = memo(function ChoiceTile({
  label,
  children,
  state = "idle",
  onPress,
  disabled,
  center,
  compact,
  style,
  accessibilityLabel,
  accessibilityHint,
  accessibilityActions,
  onAccessibilityAction,
}: ChoiceTileProps) {
  const c = useColors();

  const palette = {
    idle: { face: c.bg, border: c.line, edge: c.line, text: c.ink },
    selected: { face: c.tint, border: c.primary, edge: c.primaryDark, text: c.ink },
    correct: { face: c.tint, border: c.progress, edge: c.progressDark, text: c.ink },
    wrong: { face: c.errorTint, border: c.error, edge: c.errorDark, text: c.ink },
    dimmed: { face: c.surface, border: c.line, edge: c.line, text: c.muted },
  }[state];

  const handlePress = useCallback(() => {
    void Haptics.selectionAsync();
    playSound("tap");
    onPress?.();
  }, [onPress]);

  return (
    <Pressable3D
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ selected: state === "selected", disabled: !!disabled }}
      accessibilityActions={accessibilityActions}
      onAccessibilityAction={onAccessibilityAction}
      onPress={handlePress}
      disabled={disabled}
      face={palette.face}
      edge={palette.edge}
      border={palette.border}
      borderWidth={2}
      borderRadius={radius.md}
      style={style}
      faceStyle={[styles.face, compact && styles.compact, center && styles.center]}
    >
      {children ?? (
        <Txt variant="body" color={palette.text} center={center} maxFontSizeMultiplier={1.6}>
          {label}
        </Txt>
      )}
    </Pressable3D>
  );
});

const styles = StyleSheet.create({
  face: { minHeight: HIT + 8, paddingHorizontal: 16, paddingVertical: 12, justifyContent: "center" },
  compact: { paddingHorizontal: 10, paddingVertical: 8, minHeight: HIT },
  center: { alignItems: "center" },
});
