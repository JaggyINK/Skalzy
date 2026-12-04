import * as Haptics from "expo-haptics";
import { useCallback } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { fonts, HIT, radius } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Icon, type IconName } from "./Icon";
import { Pressable3D } from "./Pressable3D";
import { Txt } from "./Txt";

export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

interface ButtonProps {
  label: string;
  /** Icône 3D affichée avant le libellé. */
  icon?: IconName;
  onPress: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  /** Libellé VoiceOver si le texte visible contient des flèches. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
  /** Remplace les couleurs du thème (ex. bouton sur la feuille de retour). */
  colorsOverride?: { face: string; edge: string; text: string };
}

export function Button({
  label,
  icon,
  onPress,
  variant = "primary",
  disabled,
  accessibilityLabel,
  accessibilityHint,
  style,
  colorsOverride,
}: ButtonProps) {
  const c = useColors();

  const palette = (() => {
    if (disabled) return { face: c.surface, edge: c.line, text: c.muted, border: c.surface };
    if (colorsOverride) return { ...colorsOverride, border: colorsOverride.face };
    switch (variant) {
      case "primary":
        return { face: c.primary, edge: c.primaryDark, text: c.onPrimary, border: c.primary };
      case "danger":
        return { face: c.error, edge: c.errorDark, text: c.onError, border: c.error };
      case "secondary":
        return { face: c.bg, edge: c.line, text: c.ink, border: c.line };
      case "ghost":
        return { face: "transparent", edge: "transparent", text: c.muted, border: "transparent" };
    }
  })();

  const handlePress = useCallback(() => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  }, [onPress]);

  return (
    <Pressable3D
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={handlePress}
      face={palette.face}
      edge={palette.edge}
      border={palette.border}
      borderWidth={variant === "secondary" ? 2 : 0}
      depth={variant === "ghost" ? 0 : undefined}
      borderRadius={radius.md}
      style={style}
      faceStyle={styles.face}
    >
      <View style={styles.row}>
        {icon && <Icon name={icon} size={22} style={disabled ? styles.dim : undefined} />}
        <Txt style={styles.label} color={palette.text} numberOfLines={2} center maxFontSizeMultiplier={1.5}>
          {label}
        </Txt>
      </View>
    </Pressable3D>
  );
}

const styles = StyleSheet.create({
  face: { minHeight: HIT + 6, paddingHorizontal: 20, paddingVertical: 12, alignItems: "center", justifyContent: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, maxWidth: "100%" },
  dim: { opacity: 0.45 },
  label: { flexShrink: 1, fontFamily: fonts.extrabold, fontSize: 16, letterSpacing: 1, textTransform: "uppercase" },
});
