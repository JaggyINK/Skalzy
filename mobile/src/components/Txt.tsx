import { memo } from "react";
import { StyleSheet, Text, type TextProps } from "react-native";

import { FONT_SCALE, fonts } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

export type TxtVariant = "display" | "title" | "heading" | "body" | "bodyBold" | "caption" | "label";

interface TxtProps extends TextProps {
  variant?: TxtVariant;
  color?: string;
  muted?: boolean;
  center?: boolean;
}

/** Texte de l'app : police Nunito, couleur du thème, compatible avec la taille de texte dynamique. */
export const Txt = memo(function Txt({ variant = "body", color, muted, center, style, ...rest }: TxtProps) {
  const colors = useColors();
  return (
    <Text
      maxFontSizeMultiplier={variant === "display" || variant === "title" ? FONT_SCALE.title : FONT_SCALE.body}
      {...rest}
      style={[
        styles[variant],
        { color: color ?? (muted ? colors.muted : colors.ink) },
        center && styles.center,
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  display: { fontFamily: fonts.black, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.extrabold, fontSize: 24, lineHeight: 30 },
  heading: { fontFamily: fonts.extrabold, fontSize: 19, lineHeight: 25 },
  body: { fontFamily: fonts.semibold, fontSize: 17, lineHeight: 24 },
  bodyBold: { fontFamily: fonts.extrabold, fontSize: 17, lineHeight: 24 },
  caption: { fontFamily: fonts.semibold, fontSize: 14, lineHeight: 19 },
  label: { fontFamily: fonts.extrabold, fontSize: 13, lineHeight: 17, letterSpacing: 0.8, textTransform: "uppercase" },
  center: { textAlign: "center" },
});
