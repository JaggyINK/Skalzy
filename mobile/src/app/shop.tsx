import * as Haptics from "expo-haptics";
import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedNumber } from "../components/AnimatedNumber";
import { Pressable3D } from "../components/Pressable3D";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { useStreakRepair } from "../features/motivation/StreakNoticeCard";
import { useLives } from "../features/lives/useLives";
import { formatDuration } from "../lib/gamification";
import { formatGems } from "../lib/motivation/gems";
import {
  FREEZE_COST,
  HEARTS_REFILL_AMOUNT,
  HEARTS_REFILL_COST,
  MAX_FREEZES,
  type Outfit,
  type OutfitId,
  OUTFITS,
  SHOP_REFUSAL_TEXT,
} from "../lib/motivation/shop";
import { useIsPro } from "../store/entitlementsStore";
import { purchaseWithGems, type ShopOutcome } from "../services/gems";
import { useProgress } from "../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Confirme un achat en gemmes, puis l'exécute (haptique et message d'erreur en français). */
function confirmPurchase(title: string, cost: number, run: () => Promise<ShopOutcome>, onDone?: () => void, onCancel?: () => void) {
  Alert.alert(title, `Ça te coûtera ${formatGems(cost)} 💎.`, [
    { text: "Annuler", style: "cancel", onPress: onCancel },
    {
      text: "Acheter",
      onPress: async () => {
        const result = await run();
        if (result.ok) {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onDone?.();
        } else {
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
          Alert.alert("Achat impossible", SHOP_REFUSAL_TEXT[result.reason]);
          onCancel?.();
        }
      },
    },
  ]);
}

/** Boutique à gemmes : gel de série, réparation, recharge de vies, tenues de Puffy. */
export default function Shop() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const gems = useProgress((s) => s.gems);
  const freezes = useProgress((s) => s.streakFreezes);
  const owned = useProgress((s) => s.outfits);
  const equipped = useProgress((s) => s.equippedOutfit);
  const equipOutfit = useProgress((s) => s.equipOutfit);
  const isPro = useIsPro();
  const lives = useLives();
  const repair = useStreakRepair();
  const [preview, setPreview] = useState<OutfitId | null>(null);
  const [bounce, setBounce] = useState(0);
  const celebrate = useCallback(() => setBounce((n) => n + 1), []);
  const shown = preview ?? equipped;

  const onOutfit = useCallback(
    (outfit: Outfit) => {
      void Haptics.selectionAsync();
      if (owned.includes(outfit.id)) {
        equipOutfit(equipped === outfit.id ? null : outfit.id);
        setPreview(null);
        celebrate();
        return;
      }
      setPreview(outfit.id);
      confirmPurchase(
        `${outfit.emoji} ${outfit.name}`,
        outfit.cost,
        () => purchaseWithGems({ kind: "outfit", id: outfit.id }),
        () => {
          setPreview(null);
          celebrate();
        },
        () => setPreview(null),
      );
    },
    [owned, equipped, equipOutfit, celebrate],
  );

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <ScreenNav title="Boutique" modal />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.hero, { backgroundColor: c.tint }]}>
          <Puffy size={150} outfit={shown} reactKey={bounce} pose={shown ? "bravo" : "base"} accessibilityLabel="Puffy" />
          <View style={styles.balance} accessible accessibilityLabel={`Tu as ${gems} gemmes`}>
            <AnimatedNumber value={gems} prefix="💎 " style={styles.balanceValue} color={c.gem} durationMs={500} />
            <Txt variant="caption" muted>
              Gagnées en jouant : leçons, mini-jeux, quêtes, trophées
            </Txt>
          </View>
        </View>

        <Txt variant="heading" accessibilityRole="header">
          Bonus
        </Txt>

        {repair.available && (
          <ShopRow
            icon="🔧"
            title={`Réparer ta série de ${repair.count} jours`}
            subtitle={`Encore ${formatDuration(repair.msLeft ?? 0)} pour la sauver`}
            price={repair.cost === 0 ? "Gratuit" : `${formatGems(repair.cost)} 💎`}
            affordable={gems >= repair.cost}
            onPress={() => {
              if (repair.cost === 0) {
                void repair.repair().then((ok) => ok && celebrate());
                return;
              }
              Alert.alert("Réparer ta série ?", `Ça te coûtera ${formatGems(repair.cost)} 💎.`, [
                { text: "Annuler", style: "cancel" },
                { text: "Réparer", onPress: () => void repair.repair().then((ok) => ok && celebrate()) },
              ]);
            }}
          />
        )}

        <ShopRow
          icon="🧊"
          title="Gel de série"
          subtitle={`Protège ta série si tu rates une journée · ${freezes}/${MAX_FREEZES} en stock`}
          price={freezes >= MAX_FREEZES ? "Stock plein" : `${formatGems(FREEZE_COST)} 💎`}
          affordable={gems >= FREEZE_COST && freezes < MAX_FREEZES}
          disabled={freezes >= MAX_FREEZES}
          onPress={() => confirmPurchase("🧊 Gel de série", FREEZE_COST, () => purchaseWithGems({ kind: "freeze" }), celebrate)}
        />

        {!isPro && (
          <ShopRow
            icon="❤️"
            title={`Recharge de vies (+${HEARTS_REFILL_AMOUNT})`}
            subtitle={lives.unlimited ? "Ton énergie est active : garde-la pour plus tard" : `Tu as ${lives.count} vie${lives.count > 1 ? "s" : ""}`}
            price={`${formatGems(HEARTS_REFILL_COST)} 💎`}
            affordable={gems >= HEARTS_REFILL_COST}
            onPress={() => confirmPurchase(`❤️ +${HEARTS_REFILL_AMOUNT} vies`, HEARTS_REFILL_COST, () => purchaseWithGems({ kind: "hearts", isPro }), celebrate)}
          />
        )}

        <Txt variant="heading" accessibilityRole="header">
          Tenues de Puffy
        </Txt>
        <View style={styles.grid}>
          {OUTFITS.map((outfit, i) => {
            const has = owned.includes(outfit.id);
            const worn = equipped === outfit.id;
            return (
              <Animated.View key={outfit.id} entering={FadeInDown.delay(60 * i).duration(300)} style={styles.cell}>
                <Pressable3D
                  face={worn ? c.tint : c.bg}
                  edge={worn ? c.primaryDark : c.line}
                  border={worn ? c.primary : c.line}
                  borderWidth={2}
                  onPress={() => onOutfit(outfit)}
                  accessibilityRole="button"
                  accessibilityLabel={`${outfit.name}. ${has ? (worn ? "Portée, touche pour l'enlever" : "Touche pour la porter") : `${outfit.cost} gemmes`}`}
                  faceStyle={styles.outfit}
                >
                  <Txt style={styles.outfitEmoji}>{outfit.emoji}</Txt>
                  <Txt variant="bodyBold" center numberOfLines={1}>
                    {outfit.name}
                  </Txt>
                  <Txt variant="caption" muted center numberOfLines={2} style={styles.outfitDesc}>
                    {outfit.description}
                  </Txt>
                  <View style={[styles.tag, { backgroundColor: has ? (worn ? c.primary : c.surface) : c.tint }]}>
                    <Txt style={styles.tagText} color={has ? (worn ? c.onPrimary : c.ink) : gems >= outfit.cost ? c.gem : c.muted}>
                      {has ? (worn ? "Portée ✓" : "Porter") : `${formatGems(outfit.cost)} 💎`}
                    </Txt>
                  </View>
                </Pressable3D>
              </Animated.View>
            );
          })}
        </View>

        <Txt variant="caption" muted center>
          Les gemmes ne s’achètent pas : elles se gagnent en apprenant.
        </Txt>
      </ScrollView>
    </View>
  );
}

function ShopRow({
  icon,
  title,
  subtitle,
  price,
  affordable,
  disabled = false,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  price: string;
  affordable: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={`${title}. ${subtitle}. ${price}`}
      style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: c.surface }]}>
        <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.rowEmoji}>{icon}</Txt>
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyBold">{title}</Txt>
        <Txt variant="caption" muted>
          {subtitle}
        </Txt>
      </View>
      <View style={[styles.price, { backgroundColor: disabled ? c.surface : affordable ? c.gem : c.surface }]}>
        <Txt style={styles.priceText} color={disabled ? c.muted : affordable ? c.onColor : c.muted}>
          {price}
        </Txt>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, gap: space.md, paddingTop: space.sm },
  hero: { borderRadius: radius.lg, padding: space.lg, alignItems: "center", gap: space.sm },
  balance: { alignItems: "center", gap: 2 },
  balanceValue: { fontFamily: fonts.black, fontSize: 30, lineHeight: 36 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md, minHeight: 72 },
  rowIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowEmoji: { fontSize: 26, lineHeight: 32 },
  price: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
  priceText: { fontFamily: fonts.black, fontSize: 14, lineHeight: 19 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "50%", padding: 6 },
  outfit: { alignItems: "center", padding: space.md, gap: 4, minHeight: 168 },
  outfitEmoji: { fontSize: 40, lineHeight: 50 },
  outfitDesc: { minHeight: 38 },
  tag: { marginTop: 4, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  tagText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 17 },
  flex: { flex: 1 },
});
