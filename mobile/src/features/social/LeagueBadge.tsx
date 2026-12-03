import { memo } from "react";
import { type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";

import { Txt } from "../../components/Txt";
import { tierInfo } from "../../lib/social/league";
import { LEAGUE_COLORS, SHINE } from "../../theme/themes";
import { FONT_SCALE } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface LeagueBadgeProps {
  tier: number;
  size?: number;
  /** Palier pas encore atteint : grisé. */
  locked?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Badge purement décoratif (le texte voisin dit déjà la ligue). */
  decorative?: boolean;
}

/**
 * Badge de ligue : un losange « gemme » à la couleur du palier, avec un bord bas plus sombre (relief façon
 * Duolingo), un reflet, et l'emblème du palier (coquillage → diamant).
 */
export const LeagueBadge = memo(function LeagueBadge({ tier, size = 72, locked = false, style, decorative = false }: LeagueBadgeProps) {
  const c = useColors();
  const info = tierInfo(tier);
  const colors = LEAGUE_COLORS[info.tier - 1];
  const face = locked ? c.surface : colors.face;
  const edge = locked ? c.line : colors.edge;
  const side = size * 0.72;
  const depth = Math.max(2, Math.round(size * 0.06));
  const diamond = { width: side, height: side, borderRadius: size * 0.18, transform: [{ rotate: "45deg" }] };

  return (
    <View
      style={[{ width: size, height: size + depth }, styles.root, style]}
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={decorative ? undefined : `Ligue ${info.name}${locked ? ", pas encore atteinte" : ""}`}
      importantForAccessibility={decorative ? "no-hide-descendants" : "yes"}
      accessibilityElementsHidden={decorative}
    >
      <View style={[styles.layer, diamond, { backgroundColor: edge, top: (size - side) / 2 + depth }]} />
      <View style={[styles.layer, diamond, { backgroundColor: face, top: (size - side) / 2, overflow: "hidden" }]}>
        {!locked && <View style={[styles.shine, { backgroundColor: SHINE, width: side, height: side * 0.36 }]} />}
      </View>
      <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={[styles.emoji, { fontSize: size * 0.36, lineHeight: size * 0.46 }, locked && styles.dim]}>
        {info.emoji}
      </Txt>
    </View>
  );
});

const styles = StyleSheet.create({
  root: { alignItems: "center", justifyContent: "center" },
  layer: { position: "absolute" },
  shine: { position: "absolute", top: 0, left: 0 },
  emoji: { textAlign: "center" },
  dim: { opacity: 0.35 },
});
