import { Image } from "expo-image";
import { router } from "expo-router";
import { Alert, Pressable, StyleSheet, View } from "react-native";

import { IconText } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import { formatGems } from "../../lib/motivation/gems";
import { AQUARIUM_ITEMS, type AquariumItem } from "../../lib/puffy/aquarium";
import { purchaseWithGems } from "../../services/gems";
import { useProgress } from "../../store/progressStore";
import { useAccount } from "../../store/accountStore";
import { usePuffy } from "../../store/puffyStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { confirmGemsPurchase } from "../motivation/confirmGemsPurchase";
import { AQUARIUM_IMAGES } from "./decor";

/** Boutique : poissons et décors de l'aquarium de Puffy, achetés en gemmes (une fois chacun). */
export function AquariumShop({ onBought, onNeedGems }: { onBought: () => void; onNeedGems: () => void }) {
  const signedIn = useAccount((s) => s.userId !== null);
  const fish = AQUARIUM_ITEMS.filter((i) => i.kind === "fish");
  const decor = AQUARIUM_ITEMS.filter((i) => i.kind === "decor");
  return (
    <View style={styles.root}>
      <Txt variant="heading" accessibilityRole="header">
        Aquarium de Puffy
      </Txt>
      <Txt variant="caption" muted>
        Ajoute des poissons et des décors : ils apparaissent dans son aquarium (Profil){signedIn ? "." : ". Réservé aux comptes : ils sont sauvegardés et visibles sur ton profil public."}
      </Txt>
      <Txt variant="label" muted>
        Poissons
      </Txt>
      <Grid items={fish} onBought={onBought} onNeedGems={onNeedGems} />
      <Txt variant="label" muted>
        Décors
      </Txt>
      <Grid items={decor} onBought={onBought} onNeedGems={onNeedGems} />
    </View>
  );
}

function Grid({ items, onBought, onNeedGems }: { items: readonly AquariumItem[]; onBought: () => void; onNeedGems: () => void }) {
  return (
    <View style={styles.grid}>
      {items.map((item) => (
        <Cell key={item.id} item={item} onBought={onBought} onNeedGems={onNeedGems} />
      ))}
    </View>
  );
}

function Cell({ item, onBought, onNeedGems }: { item: AquariumItem; onBought: () => void; onNeedGems: () => void }) {
  const c = useColors();
  const gems = useProgress((s) => s.gems);
  const has = usePuffy((s) => s.aquarium.includes(item.id));
  const signedIn = useAccount((s) => s.userId !== null);
  const affordable = gems >= item.cost;
  const buy = () => {
    if (has) return;
    // Invité : achats de l'aquarium réservés aux comptes (sauvegardés et visibles sur le profil public).
    if (!signedIn) {
      return Alert.alert("Crée ton compte", "L'aquarium de Puffy est sauvegardé sur ton compte : crée-le pour y ajouter poissons et décors.", [
        { text: "Plus tard", style: "cancel" },
        { text: "Créer mon compte", onPress: () => router.push("/account") },
      ]);
    }
    if (!affordable) return onNeedGems();
    confirmGemsPurchase(item.name, item.cost, () => purchaseWithGems({ kind: "aquarium", id: item.id }), onBought);
  };
  return (
    <View style={styles.cell}>
      <Pressable
        onPress={buy}
        disabled={has}
        accessibilityRole="button"
        accessibilityState={{ disabled: has }}
        accessibilityLabel={`${item.name}, ${has ? "dans l'aquarium" : `${formatGems(item.cost)} gemmes`}`}
        style={({ pressed }) => [styles.card, { borderColor: has ? c.primary : c.line, backgroundColor: has ? c.tint : c.bg }, pressed && { backgroundColor: c.surface }]}
      >
        <Image source={AQUARIUM_IMAGES[item.id]} style={styles.image} contentFit="contain" />
        <Txt variant="caption" center numberOfLines={2} style={styles.name}>
          {item.name}
        </Txt>
        {has ? (
          <Txt variant="caption" color={c.accent} center numberOfLines={1}>
            Ajouté ✓
          </Txt>
        ) : (
          <IconText icon="gem" iconSize={16} gap={3} trailing maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.price} color={affordable ? c.gem : c.muted}>
            {formatGems(item.cost)}
          </IconText>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.sm },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "33.33%", padding: 6 },
  card: { borderWidth: 2, borderRadius: radius.md, padding: space.sm, alignItems: "center", gap: 2 },
  image: { width: 64, height: 64 },
  price: { fontFamily: fonts.black, fontSize: 14, lineHeight: 19 },
  name: { fontFamily: fonts.bold, minHeight: 36 },
});
