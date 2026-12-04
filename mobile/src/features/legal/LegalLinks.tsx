import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import type { LegalPage } from "../../lib/legal";
import { HIT, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Ouvre un document légal dans l'app (lu hors ligne, sans dépendre du site). */
export function openLegalPage(page: LegalPage) {
  router.push({ pathname: "/legal/[page]", params: { page } });
}

interface LegalLinksProps {
  /** Lien « Restaurer mes achats » en tête (paywall). */
  onRestore?: () => void;
}

/** Ligne de liens : (Restaurer mes achats) · CGU · Confidentialité. */
export function LegalLinks({ onRestore }: LegalLinksProps) {
  return (
    <View style={styles.links}>
      {onRestore && <LinkText label="Restaurer mes achats" onPress={onRestore} />}
      <LinkText label="CGU" onPress={() => openLegalPage("terms")} />
      <LinkText label="Confidentialité" onPress={() => openLegalPage("privacy")} />
    </View>
  );
}

function LinkText({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable onPress={onPress} accessibilityRole="link" hitSlop={10} style={({ pressed }) => [styles.hit, pressed && styles.pressed]}>
      <Txt variant="caption" color={c.muted} style={styles.underline}>
        {label}
      </Txt>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: "row", justifyContent: "center", flexWrap: "wrap", columnGap: space.lg },
  hit: { minHeight: HIT, justifyContent: "center" },
  pressed: { opacity: 0.5 },
  underline: { textDecorationLine: "underline", fontSize: 12 },
});

/** « En continuant, tu acceptes les CGU et la Politique de confidentialité » (création de compte). */
export function LegalConsentNote({ lead = "En continuant" }: { lead?: string }) {
  const c = useColors();
  const link = (label: string, page: LegalPage) => (
    <Txt variant="caption" color={c.accent} style={styles.underline} onPress={() => openLegalPage(page)} accessibilityRole="link">
      {label}
    </Txt>
  );
  return (
    <Txt variant="caption" muted center>
      {lead}, tu acceptes les {link("Conditions générales", "terms")} et la {link("Politique de confidentialité", "privacy")} de Skalzy.
    </Txt>
  );
}
