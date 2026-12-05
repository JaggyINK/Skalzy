import { Image } from "expo-image";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AnimatedNumber } from "../components/AnimatedNumber";
import { Button } from "../components/Button";
import { Icon, IconText, type IconName } from "../components/Icon";
import { Pressable3D } from "../components/Pressable3D";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { LegalLinks } from "../features/legal/LegalLinks";
import { PackCheckoutSheet } from "../features/lives/PackCheckoutSheet";
import { PackTile } from "../features/lives/OutOfLivesView";
import { useLives } from "../features/lives/useLives";
import { usePackCheckout } from "../features/lives/usePackCheckout";
import { confirmGemsPurchase } from "../features/motivation/confirmGemsPurchase";
import { AquariumShop } from "../features/puffy/AquariumShop";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { useStreakRepair } from "../features/motivation/StreakNoticeCard";
import { formatDuration, MAX_HEARTS } from "../lib/gamification";
import { formatGems } from "../lib/motivation/gems";
import {
  FREEZE_COST,
  getOutfit,
  HEARTS_REFILL_AMOUNT,
  HEARTS_REFILL_COST,
  MAX_FREEZES,
  OUTFIT_CATEGORIES,
  type OutfitCategoryId,
  type OutfitId,
  OUTFITS,
  outfitsIn,
} from "../lib/motivation/shop";
import { getOutfitImage, type PuffyPose } from "../mascot/getPuffy";
import { purchaseWithGems } from "../services/gems";
import { useIsPro } from "../store/entitlementsStore";
import { useProgress } from "../store/progressStore";
import { FONT_SCALE, fonts, radius, space } from "../theme/tokens";
import { useColors, useTheme } from "../theme/useTheme";

/**
 * Garde-robe de Puffy : grand aperçu dans le thème de l'utilisateur, catégories de skins, vignettes
 * (possédé, équipé, prix), actions Acheter / Équiper / Retirer. Puis les bonus (gel de série, réparation,
 * recharge de vies) et les packs de gemmes (achats intégrés, renonciation obligatoire).
 */
export default function Shop() {
  const c = useColors();
  const themeId = useTheme().id;
  const insets = useSafeAreaInsets();
  const gems = useProgress((s) => s.gems);
  const freezes = useProgress((s) => s.streakFreezes);
  const owned = useProgress((s) => s.outfits);
  const equipped = useProgress((s) => s.equippedOutfit);
  const equipOutfit = useProgress((s) => s.equipOutfit);
  const isPro = useIsPro();
  const lives = useLives();
  const refillUseless = lives.unlimited || lives.count >= MAX_HEARTS;
  const repair = useStreakRepair();
  const { gemPacks, checkout, openCheckout, closeCheckout, buyProduct, pending } = usePackCheckout();
  // Lien direct vers une catégorie (`/shop?category=prestige`), sinon celle du skin porté ; `/shop?section=gems` : packs de gemmes.
  const params = useLocalSearchParams<{ category?: string; section?: string }>();
  const linked = OUTFIT_CATEGORIES.find((cat) => cat.id === params.category);
  const [selected, setSelected] = useState<OutfitId>(() => (linked ? outfitsIn(linked.id)[0].id : (equipped ?? OUTFITS[0].id)));
  const [category, setCategory] = useState<OutfitCategoryId>(() => linked?.id ?? getOutfit(equipped ?? OUTFITS[0].id).category);
  const [bounce, setBounce] = useState(0);
  const [pose, setPose] = useState<PuffyPose>("base");
  const scroll = useRef<ScrollViewInstance>(null);
  const gemsY = useRef(0);

  const outfit = getOutfit(selected);
  const has = owned.includes(selected);
  const worn = equipped === selected;
  const missing = Math.max(0, outfit.cost - gems);
  const items = useMemo(() => outfitsIn(category), [category]);

  const celebrate = useCallback(() => {
    setPose("fete");
    setBounce((n) => n + 1);
  }, []);

  const pickCategory = useCallback((id: OutfitCategoryId) => {
    void Haptics.selectionAsync();
    setCategory(id);
    setSelected(outfitsIn(id)[0].id);
    setPose("base");
  }, []);

  const pickOutfit = useCallback((id: OutfitId) => {
    void Haptics.selectionAsync();
    setSelected(id);
    setPose("base");
    setBounce((n) => n + 1);
  }, []);

  const showGemPacks = useCallback(() => scroll.current?.scrollTo({ y: gemsY.current, animated: true }), []);

  const onAction = useCallback(() => {
    if (has) {
      void Haptics.selectionAsync();
      equipOutfit(worn ? null : selected);
      if (worn) setPose("degonfle");
      else celebrate();
      return;
    }
    if (missing > 0) {
      showGemPacks();
      return;
    }
    confirmGemsPurchase(outfit.name, outfit.cost, () => purchaseWithGems({ kind: "outfit", id: selected }), celebrate);
  }, [has, worn, selected, missing, outfit, equipOutfit, celebrate, showGemPacks]);

  const actionLabel = has ? (worn ? "Retirer" : "Équiper") : missing > 0 ? "Obtenir des gemmes" : `Acheter · ${formatGems(outfit.cost)} gemmes`;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <ScreenNav title="Garde-robe de Puffy" modal />
      <ScrollView ref={scroll} contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.hero, { backgroundColor: c.tint }]}>
          <View style={[styles.balancePill, { backgroundColor: c.bg }]} accessible accessibilityLabel={`Tu as ${gems} gemmes`}>
            <Icon name="gem" size={22} />
            <AnimatedNumber value={gems} style={styles.balanceValue} color={c.gem} durationMs={500} />
          </View>
          <Puffy size={170} outfit={selected} pose={pose} reactKey={bounce} accessibilityLabel={`Puffy avec le skin ${outfit.name}`} />
          <Txt variant="heading" center accessibilityRole="header">
            {outfit.name}
          </Txt>
          <Txt variant="caption" muted center>
            {outfit.description}
          </Txt>
          <Button
            label={actionLabel}
            icon={has ? undefined : "gem"}
            variant={worn ? "secondary" : "primary"}
            onPress={onAction}
            style={styles.action}
            accessibilityHint={!has && missing > 0 ? `Il te manque ${formatGems(missing)} gemmes : affiche les packs de gemmes` : undefined}
          />
          {!has && missing > 0 && (
            <Txt variant="caption" muted center>
              Il te manque {formatGems(missing)} gemmes. Gagne-en en jouant, ou prends un pack plus bas.
            </Txt>
          )}
        </View>

        <View style={styles.categories} accessibilityRole="tablist">
          {OUTFIT_CATEGORIES.map((cat) => {
            const active = cat.id === category;
            const image = getOutfitImage(themeId, cat.cover);
            return (
              <Pressable
                key={cat.id}
                onPress={() => pickCategory(cat.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`${cat.name}, de ${formatGems(cat.range[0])} à ${formatGems(cat.range[1])} gemmes`}
                style={[styles.category, { borderColor: active ? c.primary : c.line, backgroundColor: active ? c.tint : c.bg }]}
              >
                {image !== null && <Image source={image} style={styles.categoryImage} contentFit="contain" />}
                <Txt variant="caption" center numberOfLines={1} maxFontSizeMultiplier={FONT_SCALE.compact} style={active ? styles.categoryActive : undefined} color={active ? c.ink : c.muted}>
                  {cat.name}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.grid}>
          {items.map((item, i) => {
            const mine = owned.includes(item.id);
            const on = equipped === item.id;
            const picked = selected === item.id;
            const image = getOutfitImage(themeId, item.id);
            return (
              <Animated.View key={item.id} entering={FadeInDown.delay(50 * i).duration(260)} style={styles.cell}>
                <Pressable3D
                  face={picked ? c.tint : c.bg}
                  edge={picked ? c.primaryDark : c.line}
                  border={picked ? c.primary : c.line}
                  borderWidth={2}
                  onPress={() => pickOutfit(item.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: picked }}
                  accessibilityLabel={`${item.name}. ${mine ? (on ? "Équipé" : "Possédé") : `${item.cost} gemmes`}`}
                  faceStyle={styles.thumb}
                >
                  {image !== null && <Image source={image} style={styles.thumbImage} contentFit="contain" />}
                  <Txt variant="bodyBold" center numberOfLines={1}>
                    {item.name}
                  </Txt>
                  <View style={[styles.tag, { backgroundColor: on ? c.primary : mine ? c.surface : c.tint }]}>
                    {mine ? (
                      <Txt style={styles.tagText} color={on ? c.onPrimary : c.ink} maxFontSizeMultiplier={FONT_SCALE.badge}>
                        {on ? "Équipé" : "Possédé"}
                      </Txt>
                    ) : (
                      <IconText icon="gem" iconSize={16} gap={3} trailing style={styles.tagText} color={gems >= item.cost ? c.gem : c.muted} maxFontSizeMultiplier={FONT_SCALE.badge}>
                        {formatGems(item.cost)}
                      </IconText>
                    )}
                  </View>
                </Pressable3D>
              </Animated.View>
            );
          })}
        </View>

        <Txt variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
          Bonus
        </Txt>

        {repair.available && (
          <ShopRow
            icon="tools"
            title={`Réparer ta série de ${repair.count} jours`}
            subtitle={`Encore ${formatDuration(repair.msLeft ?? 0)} pour la sauver`}
            price={repair.cost === 0 ? "Gratuit" : formatGems(repair.cost)}
            gems={repair.cost > 0}
            affordable={gems >= repair.cost}
            onPress={() => {
              if (repair.cost === 0) {
                void repair.repair().then((ok) => ok && celebrate());
                return;
              }
              Alert.alert("Réparer ta série ?", `Ça te coûtera ${formatGems(repair.cost)} gemmes.`, [
                { text: "Annuler", style: "cancel" },
                { text: "Réparer", onPress: () => void repair.repair().then((ok) => ok && celebrate()) },
              ]);
            }}
          />
        )}

        <ShopRow
          icon="ice-cube"
          title="Gel de série"
          subtitle={`Protège ta série si tu rates une journée · ${freezes}/${MAX_FREEZES} en stock`}
          price={freezes >= MAX_FREEZES ? "Stock plein" : formatGems(FREEZE_COST)}
          gems={freezes < MAX_FREEZES}
          affordable={gems >= FREEZE_COST && freezes < MAX_FREEZES}
          disabled={freezes >= MAX_FREEZES}
          onPress={() => confirmGemsPurchase("Gel de série", FREEZE_COST, () => purchaseWithGems({ kind: "freeze" }), celebrate)}
        />

        {!isPro && (
          <ShopRow
            icon="heart"
            title={`Recharge de vies (jusqu'à ${HEARTS_REFILL_AMOUNT})`}
            subtitle={lives.unlimited ? "Tes vies sont déjà illimitées" : `Tu as ${lives.count} vie${lives.count > 1 ? "s" : ""}`}
            // Vies pleines ou illimitées : rien à recharger (pas de gemmes dépensées pour rien).
            price={refillUseless ? "Déjà pleines" : formatGems(HEARTS_REFILL_COST)}
            gems={!refillUseless}
            affordable={gems >= HEARTS_REFILL_COST && !refillUseless}
            disabled={refillUseless}
            onPress={() => confirmGemsPurchase(`Recharge de vies`, HEARTS_REFILL_COST, () => purchaseWithGems({ kind: "hearts", isPro }), celebrate)}
          />
        )}

        <View
          onLayout={(e) => {
            if (params.section === "aquarium") scroll.current?.scrollTo({ y: e.nativeEvent.layout.y, animated: false });
          }}
        >
          <AquariumShop onBought={celebrate} onNeedGems={showGemPacks} />
        </View>

        <View
          style={styles.gemsSection}
          onLayout={(e) => {
            gemsY.current = e.nativeEvent.layout.y;
            if (params.section === "gems") scroll.current?.scrollTo({ y: gemsY.current, animated: false });
          }}
        >
          <Txt variant="heading" accessibilityRole="header" style={styles.sectionTitle}>
            Gemmes
          </Txt>
          <View style={styles.packs}>
            {gemPacks.map((p) => (
              <PackTile key={p.id} product={p} pending={pending} onSelect={openCheckout} />
            ))}
          </View>
          <Txt variant="caption" muted center>
            Les gemmes sont la monnaie du jeu, sans valeur en argent réel. Tu en gagnes aussi avec les leçons, les mini-jeux, les quêtes et les trophées.
          </Txt>
        </View>
        <LegalLinks />
      </ScrollView>
      <PackCheckoutSheet product={checkout} busy={pending !== null} onBuy={buyProduct} onClose={closeCheckout} />
    </View>
  );
}

function ShopRow({
  icon,
  title,
  subtitle,
  price,
  gems = false,
  affordable,
  disabled = false,
  onPress,
}: {
  icon: IconName;
  title: string;
  subtitle: string;
  price: string;
  /** Prix en gemmes : icône de gemme après le montant. */
  gems?: boolean;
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
      accessibilityLabel={`${title}. ${subtitle}. ${price}${gems ? " gemmes" : ""}`}
      style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: c.surface }]}>
        <Icon name={icon} size={34} />
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyBold">{title}</Txt>
        <Txt variant="caption" muted>
          {subtitle}
        </Txt>
      </View>
      <View style={[styles.price, { backgroundColor: disabled || !affordable ? c.surface : c.bg, borderColor: disabled || !affordable ? c.surface : c.gem }]}>
        {gems ? (
          <IconText icon="gem" iconSize={18} gap={3} trailing maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.priceText} color={disabled || !affordable ? c.muted : c.gem}>
            {price}
          </IconText>
        ) : (
          <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.priceText} color={disabled ? c.muted : affordable ? c.gem : c.muted}>
            {price}
          </Txt>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, gap: space.md, paddingTop: space.sm },
  hero: { borderRadius: radius.lg, padding: space.lg, alignItems: "center", gap: space.xs },
  balancePill: { position: "absolute", top: space.md, right: space.md, flexDirection: "row", alignItems: "center", gap: 4, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, zIndex: 1 },
  balanceValue: { fontFamily: fonts.black, fontSize: 18, lineHeight: 24, fontVariant: ["tabular-nums"] },
  action: { alignSelf: "stretch", marginTop: space.sm },
  categories: { flexDirection: "row", gap: space.sm },
  category: { flex: 1, alignItems: "center", borderWidth: 2, borderRadius: radius.md, paddingVertical: space.xs, paddingHorizontal: 2, minHeight: 44 },
  categoryImage: { width: 48, height: 48 },
  categoryActive: { fontFamily: fonts.black },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "50%", padding: 6 },
  thumb: { alignItems: "center", padding: space.sm, gap: 2 },
  thumbImage: { width: 96, height: 96 },
  tag: { marginTop: 4, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  tagText: { fontFamily: fonts.black, fontSize: 13, lineHeight: 17 },
  sectionTitle: { marginTop: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md, minHeight: 72 },
  rowIcon: { width: 48, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  price: { borderRadius: radius.pill, borderWidth: 2, paddingHorizontal: space.md, paddingVertical: 4 },
  priceText: { fontFamily: fonts.black, fontSize: 14, lineHeight: 19 },
  gemsSection: { gap: space.md },
  packs: { flexDirection: "row", marginHorizontal: -6 },
  flex: { flex: 1 },
});
