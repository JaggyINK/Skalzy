import { router } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import { space } from "../../theme/tokens";

/** Barre de titre des écrans de motivation : retour (ou fermer pour une modale), titre, élément à droite. */
export function ScreenNav({ title, modal = false, right, topInset = 0 }: { title: string; modal?: boolean; right?: ReactNode; topInset?: number }) {
  return (
    <View style={[styles.nav, { paddingTop: topInset + space.sm }]}>
      <IconButton
        symbol={modal ? "xmark" : "chevron.left"}
        onPress={() => (router.canGoBack() ? router.back() : router.replace("/profile"))}
        accessibilityLabel={modal ? "Fermer" : "Retour"}
      />
      <Txt variant="heading" accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {title}
      </Txt>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm },
  title: { flex: 1, textAlign: "center" },
  right: { minWidth: 44, alignItems: "flex-end" },
});
