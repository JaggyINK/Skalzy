import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { useEffect, useId } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOutUp, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Confetti } from "../../components/Confetti";
import { Txt } from "../../components/Txt";
import { getTrophy, type NewTrophy, TIER_COLORS, TIER_MEDALS, TIER_NAMES } from "../../lib/motivation/trophies";
import { useCelebrations } from "../../store/celebrationsStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { SHADOW } from "../../theme/themes";
import { useColors } from "../../theme/useTheme";
import { playSound } from "../../services/sounds";

const VISIBLE_MS = 4000;

/**
 * Petite célébration au déblocage d'un trophée : bandeau en haut de l'écran + confettis, au-dessus de
 * n'importe quel écran. Un lot de paliers débloqués ensemble = une seule célébration (le plus haut palier).
 */
export function TrophyCelebration() {
  const hostId = useId();
  const register = useCelebrations((s) => s.register);
  const unregister = useCelebrations((s) => s.unregister);
  const active = useCelebrations((s) => s.hosts.at(-1) === hostId);
  const batch = useCelebrations((s) => s.batches[0]);

  useEffect(() => {
    register(hostId);
    return () => unregister(hostId);
  }, [hostId, register, unregister]);

  if (!active || !batch || batch.length === 0) return null;
  // La clé remonte le bandeau pour chaque lot.
  return <Banner key={batch.map((t) => `${t.id}-${t.tierIndex}`).join("|")} batch={batch} />;
}

function Banner({ batch }: { batch: NewTrophy[] }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const dismiss = useCelebrations((s) => s.dismiss);
  const best = batch.reduce((a, b) => (b.tierIndex > a.tierIndex ? b : a), batch[0]);
  const def = getTrophy(best.id);
  const gems = batch.reduce((sum, t) => sum + t.gems, 0);

  useEffect(() => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    playSound("trophy");
    const id = setTimeout(() => dismiss(batch), VISIBLE_MS);
    return () => clearTimeout(id);
  }, [dismiss, batch]);

  if (!def) return null;
  const tierColor = TIER_COLORS[best.tierIndex] ?? c.xp;
  const others = batch.length - 1;

  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Confetti count={40} />
      <Animated.View entering={ZoomIn.springify().damping(13)} exiting={FadeOutUp.duration(250)} style={[styles.wrap, { top: insets.top + space.sm }]}>
        <Pressable
          onPress={() => {
            dismiss(batch);
            router.push("/trophies");
          }}
          accessibilityRole="button"
          accessibilityLiveRegion="assertive"
          accessibilityLabel={`Trophée débloqué : ${def.title}, palier ${TIER_NAMES[best.tierIndex]}. Plus ${gems} gemmes. Ouvre les trophées`}
          style={[styles.card, { backgroundColor: c.bg, borderColor: tierColor }]}
        >
          <View style={[styles.medal, { backgroundColor: tierColor }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.icon}>{def.icon}</Txt>
          </View>
          <View style={styles.flex}>
            <Txt variant="label" color={tierColor}>
              {TIER_MEDALS[best.tierIndex]} Trophée {TIER_NAMES[best.tierIndex]}
            </Txt>
            <Txt variant="bodyBold" numberOfLines={1}>
              {def.title}
            </Txt>
            <Txt variant="caption" muted numberOfLines={1}>
              {def.describe(def.tiers[best.tierIndex] ?? 0)}
              {others > 0 ? ` · et ${others} autre${others > 1 ? "s" : ""}` : ""}
            </Txt>
          </View>
          <View style={[styles.gems, { backgroundColor: c.gem }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.gemsText} color={c.onColor}>
              +{gems} 💎
            </Txt>
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: space.lg, right: space.lg },
  card: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: space.md,
    shadowColor: SHADOW,
    shadowOpacity: 0.18,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  medal: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  icon: { fontSize: 26, lineHeight: 32 },
  gems: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 4 },
  gemsText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 17 },
  flex: { flex: 1 },
});
