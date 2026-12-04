import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut, ZoomIn } from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { formatDuration, livesStatus, type LivesStatus, MAX_HEARTS } from "../../lib/gamification";
import { useIsPro } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, HIT, radius, space } from "../../theme/tokens";
import { SHADOW } from "../../theme/themes";
import { useColors } from "../../theme/useTheme";
import { formatEnergyEnd } from "./format";
import { useLives } from "./useLives";
import { Icon, IconText, type IconName } from "../../components/Icon";

const BUBBLE_MS = 3500;

function accessibilityText(lives: LivesStatus): string {
  switch (lives.mode) {
    case "pro":
      return "Vies illimitées avec Skalzy Pro";
    case "energy":
      return `Vies illimitées, énergie active encore ${formatDuration(lives.energyMsLeft ?? 0)}`;
    case "hearts":
      return `${lives.count} vie${lives.count > 1 ? "s" : ""}`;
  }
}

/**
 * Compteur de vies des en-têtes : nombre de vies, ou ∞ pendant l'énergie et avec Pro.
 * Un appui affiche le détail (temps d'énergie restant, prochaine vie) ; à 0 vie, ouvre « Plus de vies ».
 */
export const LivesPill = memo(function LivesPill() {
  const c = useColors();
  const lives = useLives();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(false), BUBBLE_MS);
    return () => clearTimeout(id);
  }, [open]);

  const onPress = useCallback(() => {
    void Haptics.selectionAsync();
    if (lives.blocked) {
      router.push("/out-of-hearts");
      return;
    }
    setOpen((v) => !v);
  }, [lives.blocked]);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onPress}
        hitSlop={4}
        accessibilityRole="button"
        accessibilityLabel={accessibilityText(lives)}
        accessibilityHint={lives.blocked ? "Ouvre les options pour récupérer des vies" : "Affiche le détail de tes vies"}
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
      {open && <LivesBubble />}
    </View>
  );
});

/** Bulle de détail, avec une horloge à la seconde tant qu'elle est ouverte. */
function LivesBubble() {
  const c = useColors();
  const now = useNow(1000);
  const hearts = useProgress((s) => s.hearts);
  const energyUntil = useProgress((s) => s.energyUntil);
  const isPro = useIsPro();
  const lives = livesStatus({ hearts, energyUntil, isPro }, now);

  let icon: IconName;
  let title: string;
  let detail: string;
  if (lives.mode === "pro") {
    icon = "star";
    title = "Skalzy Pro";
    detail = "Vies illimitées";
  } else if (lives.mode === "energy") {
    icon = "bolt";
    title = `Énergie : encore ${formatDuration(lives.energyMsLeft ?? 0)}`;
    detail = `Illimitées jusqu'à ${formatEnergyEnd(lives.energyUntil ?? now)}`;
  } else if (lives.nextHeartMs !== null) {
    icon = "heart";
    title = `${lives.count} / ${MAX_HEARTS}`;
    detail = `+1 vie dans ${formatDuration(lives.nextHeartMs)}`;
  } else {
    icon = "heart";
    title = `${lives.count} vie${lives.count > 1 ? "s" : ""}`;
    detail = lives.count > MAX_HEARTS ? `Recharge en pause au-dessus de ${MAX_HEARTS}` : "Tes vies sont au max";
  }

  return (
    <Animated.View
      entering={ZoomIn.springify().damping(16)}
      exiting={FadeOut.duration(150)}
      style={[styles.bubble, { backgroundColor: c.inverseBg }]}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.arrow, { backgroundColor: c.inverseBg }]} />
      <IconText icon={icon} iconSize={18} style={styles.bubbleTitle} color={c.inverseInk}>
        {title}
      </IconText>
      <Txt variant="caption" color={c.inverseMuted}>
        {detail}
      </Txt>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { zIndex: 20 },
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
  bubble: {
    position: "absolute",
    top: HIT + 2,
    right: 0,
    width: 240,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: 2,
    shadowColor: SHADOW,
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  arrow: { position: "absolute", top: -5, right: 18, width: 12, height: 12, transform: [{ rotate: "45deg" }], borderRadius: 2 },
  bubbleTitle: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 20 },
});
