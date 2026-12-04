import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, useCallback } from "react";
import { Alert, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { FadeInDown, FadeOut } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { formatDuration } from "../../lib/gamification";
import { formatGems } from "../../lib/motivation/gems";
import { SHOP_REFUSAL_TEXT } from "../../lib/motivation/shop";
import { repairCost, repairMsLeft } from "../../lib/motivation/streakGuard";
import { purchaseWithGems } from "../../services/gems";
import { useIsPro } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { IconText } from "../../components/Icon";

/** Hook partagé (accueil, boutique) : réparation de série possible, prix, temps restant et action. */
export function useStreakRepair() {
  const now = useNow(60_000);
  const isPro = useIsPro();
  const loss = useProgress((s) => s.streakLoss);
  const msLeft = repairMsLeft(loss, now);
  const cost = repairCost(isPro);

  const run = useCallback(async () => {
    const result = await purchaseWithGems({ kind: "repair", isPro });
    if (result.ok) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      return true;
    }
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert("Réparation impossible", SHOP_REFUSAL_TEXT[result.reason]);
    return false;
  }, [isPro]);

  return { available: msLeft !== null, msLeft, cost, isPro, count: loss?.count ?? 0, repair: run };
}

/** Message de Puffy au retour : gel consommé, ou série perdue (avec la réparation si elle est possible). */
export const StreakNoticeCard = memo(function StreakNoticeCard({ style }: { style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const notice = useProgress((s) => s.streakNotice);
  const freezes = useProgress((s) => s.streakFreezes);
  const streak = useProgress((s) => s.streak.count);
  const dismiss = useProgress((s) => s.dismissStreakNotice);
  const repair = useStreakRepair();

  if (!notice) return null;

  if (notice.kind === "frozen") {
    const n = notice.days.length;
    return (
      <View style={style}>
        <Animated.View
          entering={FadeInDown.duration(350)}
          exiting={FadeOut.duration(200)}
          style={[styles.card, { backgroundColor: c.tint, borderColor: c.freeze }]}
        >
          <View style={styles.row}>
            <Puffy size={84} pose="bravo" />
            <View style={styles.flex}>
              <IconText icon="ice-cube" iconSize={20} gap={4} variant="label" color={c.accent}>
                {n > 1 ? `${n} gels utilisés` : "Gel utilisé"}
              </IconText>
              <Txt variant="heading">Ta série de {streak} jours est sauvée !</Txt>
              <Txt variant="caption" muted>
                {n > 1 ? `Tu as manqué ${n} jours` : "Tu as manqué une journée"} : {n > 1 ? "tes gels ont" : "ton gel a"} pris le
                relais. {freezes > 0 ? `Il te reste ${freezes} gel${freezes > 1 ? "s" : ""}.` : "Plus de gel en stock."}
              </Txt>
            </View>
          </View>
          <View style={styles.actions}>
            <Button label="Merci Puffy !" onPress={dismiss} style={styles.flex} />
            {freezes === 0 && <Button label="Boutique" variant="secondary" onPress={() => router.push("/shop")} />}
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <View style={style}>
      <Animated.View
        entering={FadeInDown.duration(350)}
        exiting={FadeOut.duration(200)}
        style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
      >
        <View style={styles.row}>
          <Puffy size={84} pose="degonfle" />
          <View style={styles.flex}>
            <IconText icon="heart-broken" iconSize={20} gap={4} variant="label" color={c.heart}>
              Série perdue
            </IconText>
            <Txt variant="heading">
              {notice.count} jour{notice.count > 1 ? "s" : ""} de série envolé{notice.count > 1 ? "s" : ""}
            </Txt>
            <Txt variant="caption" muted>
              {repair.available && repair.msLeft !== null
                ? `Tu peux la réparer pendant encore ${formatDuration(repair.msLeft)}.`
                : "Pas grave : une leçon aujourd'hui et c'est reparti !"}
            </Txt>
          </View>
        </View>
        <View style={styles.actions}>
          {repair.available ? (
            <>
              <Button
                label={repair.cost === 0 ? "Réparer (Pro)" : `Réparer · ${formatGems(repair.cost)}`}
                icon={repair.cost === 0 ? undefined : "gem"}
                accessibilityLabel={repair.cost === 0 ? "Réparer (Pro)" : `Réparer pour ${formatGems(repair.cost)} gemmes`}
                onPress={() => void repair.repair()}
                style={styles.flex}
              />
              <Button label="Non merci" variant="ghost" onPress={dismiss} />
            </>
          ) : (
            <Button label="C'est reparti" onPress={dismiss} style={styles.flex} />
          )}
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  actions: { flexDirection: "row", gap: space.sm, alignItems: "center" },
  flex: { flex: 1 },
});
