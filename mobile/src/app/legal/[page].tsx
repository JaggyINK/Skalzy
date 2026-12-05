import { useLocalSearchParams } from "expo-router";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import { LEGAL_DOCS } from "../../content/legal";
import { LegalDocument } from "../../features/legal/LegalDocument";
import { isLegalPage, LEGAL_TITLES } from "../../lib/legal";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { goBack } from "../../features/navigation/goBack";

/** Document légal lu dans l'app (hors ligne) : CGU / CGV, confidentialité, mentions légales. */
export default function LegalScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  const c = useColors();
  const insets = useSafeAreaInsets();
  const known = isLegalPage(page);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { borderBottomColor: c.line }]}>
        <View style={styles.spacer} />
        <Txt variant="bodyBold" numberOfLines={1} style={styles.title} accessibilityRole="header">
          {known ? LEGAL_TITLES[page] : "Document introuvable"}
        </Txt>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
      </View>
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        {known ? (
          <LegalDocument source={LEGAL_DOCS[page]} />
        ) : (
          <Txt center muted>
            Ce document n&apos;existe pas.
          </Txt>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, paddingTop: space.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, textAlign: "center" },
  spacer: { width: 44 },
  scroll: { padding: space.lg },
});
