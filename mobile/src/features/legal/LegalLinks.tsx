import * as WebBrowser from "expo-web-browser";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { LEGAL_URLS, type LegalPage } from "../../lib/legal";
import { HIT, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Ouvre une page légale dans le navigateur intégré (SFSafariViewController). */
export function openLegalPage(page: LegalPage) {
  void WebBrowser.openBrowserAsync(LEGAL_URLS[page], {
    presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
  }).catch(() => undefined);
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
