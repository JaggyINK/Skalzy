import { useEffect } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, SlideInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import type { Consumable, ConsumablePurchaseResult } from "../../services/purchases";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { LegalLinks } from "../legal/LegalLinks";
import { useWaiverGate } from "../purchases/useWaiverGate";
import { WaiverCheckbox } from "../purchases/WaiverCheckbox";
import { Icon } from "../../components/Icon";

interface PackCheckoutSheetProps {
  /** Pack choisi, ou null : feuille fermée. */
  product: Consumable | null;
  busy: boolean;
  onBuy: (product: Consumable) => Promise<ConsumablePurchaseResult | null>;
  onClose: () => void;
}

export function describeGrant(product: Pick<Consumable, "grant" | "shortLabel">): string {
  switch (product.grant.kind) {
    case "hearts":
      return `${product.grant.amount} vies ajoutées tout de suite à ton stock.`;
    case "energy":
      return `Vies illimitées pendant ${product.shortLabel}, dès l'achat (le décompte ne se met pas en pause).`;
    case "gems":
      return `${product.shortLabel} gemmes ajoutées à ton solde, pour habiller Puffy. Monnaie du jeu, sans valeur en argent réel.`;
  }
}

/** Feuille de confirmation d'un pack (vies ou gemmes) : récapitulatif, renonciation obligatoire, achat. */
export function PackCheckoutSheet({ product, busy, onBuy, onClose }: PackCheckoutSheetProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const waiver = useWaiverGate();
  const { reset } = waiver;

  // Nouvelle feuille = case décochée (jamais pré-cochée).
  useEffect(() => {
    if (product) reset();
  }, [product, reset]);

  const confirm = async () => {
    if (!product || busy) return;
    const result = await waiver.guard(product.productId, () => onBuy(product));
    if (result?.ok) onClose();
  };

  const isGems = product?.grant.kind === "gems";

  return (
    <Modal visible={product !== null} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={[styles.backdrop, { backgroundColor: c.scrim }]} onPress={busy ? undefined : onClose} accessibilityLabel="Fermer" accessibilityRole="button" />
      {product && (
        <Animated.View
          entering={SlideInDown.springify().damping(18).stiffness(180)}
          style={[styles.sheet, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.md }]}
          accessibilityViewIsModal
        >
          <View style={[styles.grabber, { backgroundColor: c.line }]} />
          <Animated.View entering={FadeIn.delay(80)} style={styles.summary}>
            <View style={[styles.icon, { backgroundColor: isGems ? c.tint : c.errorTint }]}>
              <Icon name={isGems ? "gem" : "heart"} size={32} />
            </View>
            <View style={styles.flex}>
              <Txt variant="heading" accessibilityRole="header">
                {product.title}
              </Txt>
              <Txt variant="caption" muted>
                {describeGrant(product)}
              </Txt>
            </View>
            <Txt style={styles.price} color={c.accent}>
              {product.priceLabel}
            </Txt>
          </Animated.View>

          <WaiverCheckbox checked={waiver.checked} onChange={waiver.setChecked} nudge={waiver.nudge} />
          <Button
            label={busy ? "Un instant…" : `Acheter · ${product.priceLabel}`}
            onPress={confirm}
            disabled={busy}
            accessibilityHint={waiver.checked ? undefined : "Coche d'abord la case sur le droit de rétractation"}
          />
          <Txt variant="caption" muted center style={styles.note}>
            Paiement unique via ton compte Apple. Achat consommable : il ne se restaure pas.
          </Txt>
          <Button label="Annuler" variant="ghost" onPress={onClose} disabled={busy} />
          <LegalLinks />
        </Animated.View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { ...StyleSheet.absoluteFill },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingHorizontal: space.xl,
    paddingTop: space.sm,
    gap: space.md,
  },
  grabber: { alignSelf: "center", width: 40, height: 5, borderRadius: 3, marginBottom: space.xs },
  summary: { flexDirection: "row", alignItems: "center", gap: space.md },
  icon: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
  price: { fontFamily: fonts.black, fontSize: 20, lineHeight: 26 },
  note: { fontSize: 11, lineHeight: 15 },
});
