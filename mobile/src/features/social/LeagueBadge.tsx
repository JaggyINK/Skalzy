import { memo } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { Icon } from "../../components/Icon";
import { tierInfo } from "../../lib/social/league";

interface LeagueBadgeProps {
  tier: number;
  size?: number;
  /** Palier pas encore atteint : grisé. */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Badge purement décoratif (le texte voisin dit déjà la ligue). */
  decorative?: boolean;
}

/** Badge de ligue : l'écusson 3D du palier (Bronze → Diamant), grisé tant qu'il n'est pas atteint. */
export const LeagueBadge = memo(function LeagueBadge({ tier, size = 72, locked = false, style, decorative = false }: LeagueBadgeProps) {
  const info = tierInfo(tier);
  return (
    <View
      style={[{ width: size, height: size }, styles.root, style]}
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={decorative ? undefined : `Ligue ${info.name}${locked ? ", pas encore atteinte" : ""}`}
      importantForAccessibility={decorative ? "no-hide-descendants" : "yes"}
      accessibilityElementsHidden={decorative}
    >
      <Icon name={info.icon} size={size} style={locked ? styles.dim : undefined} />
    </View>
  );
});

const styles = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center" },
  dim: { opacity: 0.35 },
});
