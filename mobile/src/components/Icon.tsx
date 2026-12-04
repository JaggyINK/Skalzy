import { Image } from "expo-image";
import { memo, type ReactNode } from "react";
import { type StyleProp, StyleSheet, type TextProps, View, type ImageStyle, type ViewStyle } from "react-native";

import { ICONS, type IconName } from "../icons/icons.generated";
import { space } from "../theme/tokens";
import { Txt, type TxtVariant } from "./Txt";

export type { IconName } from "../icons/icons.generated";

/** Vérifie qu'une chaîne est un nom d'icône connu (contenu dynamique, tests). */
export function isIconName(value: string): value is IconName {
  return Object.prototype.hasOwnProperty.call(ICONS, value);
}

interface IconProps {
  name: IconName;
  /** Côté en points (défaut 20). */
  size?: number;
  style?: StyleProp<ImageStyle>;
  /** Sans libellé, l'icône est décorative : masquée pour VoiceOver. */
  accessibilityLabel?: string;
}

/**
 * Icône 3D maison (remplace les emojis Apple). Les PNG ne se recolorent pas selon le thème :
 * leur rendu (volume, contour) reste lisible sur fond clair comme sombre.
 */
export const Icon = memo(function Icon({ name, size = 20, style, accessibilityLabel }: IconProps) {
  const labelled = accessibilityLabel !== undefined;
  return (
    <Image
      source={ICONS[name]}
      style={[{ width: size, height: size }, style]}
      contentFit="contain"
      cachePolicy="memory"
      accessible={labelled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={labelled ? "image" : undefined}
      accessibilityElementsHidden={!labelled}
      importantForAccessibility={labelled ? "yes" : "no-hide-descendants"}
      accessibilityIgnoresInvertColors
    />
  );
});

interface IconTextProps extends Omit<TextProps, "children"> {
  icon: IconName;
  children: ReactNode;
  /** Côté de l'icône (défaut : hauteur de ligne de la variante, plafonnée à 22). */
  iconSize?: number;
  variant?: TxtVariant;
  color?: string;
  muted?: boolean;
  center?: boolean;
  gap?: number;
  /** Style du conteneur (ligne). */
  containerStyle?: StyleProp<ViewStyle>;
  /** Icône après le texte plutôt qu'avant. */
  trailing?: boolean;
}

const LINE: Record<TxtVariant, number> = { display: 30, title: 26, heading: 22, body: 20, bodyBold: 20, caption: 16, label: 15 };

/**
 * Ligne « icône + texte » alignée au centre : remplace les emojis écrits dans une même chaîne que le texte.
 * L'icône garde une taille fixe ; le texte peut passer à la ligne sans la décaler.
 */
export const IconText = memo(function IconText({
  icon,
  children,
  iconSize,
  variant = "body",
  gap = space.xs + 2,
  containerStyle,
  trailing,
  center,
  ...txt
}: IconTextProps) {
  const size = iconSize ?? LINE[variant];
  const image = <Icon name={icon} size={size} />;
  return (
    <View style={[styles.row, center && styles.center, { gap }, containerStyle]}>
      {!trailing && image}
      <Txt variant={variant} {...txt} style={[styles.shrink, txt.style]}>
        {children}
      </Txt>
      {trailing && image}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center" },
  center: { justifyContent: "center" },
  shrink: { flexShrink: 1 },
});
