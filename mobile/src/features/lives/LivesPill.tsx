import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, useCallback } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { formatDuration, type LivesStatus } from "../../lib/gamification";
import { FONT_SCALE, fonts, HIT } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { useLives } from "./useLives";
import { Icon } from "../../components/Icon";

function accessibilityText(lives: LivesStatus): string {
  switch (lives.mode) {
    case "pro":
      return "Vies illimitées avec Skalzy Pro";
    case "energy":
      return `Vies illimitées encore ${formatDuration(lives.energyMsLeft ?? 0)}`;
    case "hearts":
      return `${lives.count} vie${lives.count > 1 ? "s" : ""}`;
  }
}

/**
 * Compteur de vies des en-têtes : nombre de vies, ou ∞ pendant les vies illimitées (pack) et avec Pro.
 * Un appui ouvre la feuille « Tes vies » (recharge, révision, packs, Pro), aussi à 0 vie.
 */
export const LivesPill = memo(function LivesPill() {
  const c = useColors();
  const lives = useLives();

  const onPress = useCallback(() => {
    void Haptics.selectionAsync();
    router.push("/sheets/lives");
  }, []);

  return (
    <Pressable
      onPress={onPress}
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={accessibilityText(lives)}
      accessibilityHint={lives.blocked ? "Ouvre les options pour récupérer des vies" : "Ouvre le détail de tes vies"}
      style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
    >
      <View>
        <Icon name="heart" size={24} />
        {lives.mode === "energy" && (
          <View style={[styles.energyBadge, { backgroundColor: c.xp, borderColor: c.bg }]}>
            <Icon name="bolt" size={12} />
          </View>
        )}
      </View>
      <Txt style={[styles.value, lives.unlimited && styles.infinity, lives.mode === "energy" && styles.afterBadge]} color={c.heart} maxFontSizeMultiplier={FONT_SCALE.compact}>
        {lives.unlimited ? "∞" : lives.count}
      </Txt>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: HIT, paddingHorizontal: 6 },
  pressed: { opacity: 0.6 },
  energyBadge: {
    position: "absolute",
    right: -6,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  value: { fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
  // Le glyphe ∞ de Nunito est petit : police système, plus grande.
  infinity: { fontFamily: undefined, fontWeight: "900", fontSize: 24, lineHeight: 26 },
  afterBadge: { marginLeft: 4 },
});
