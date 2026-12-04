import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, View } from "react-native";

import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

export function openAsk(question?: string) {
  router.push(question ? { pathname: "/ask", params: { q: question } } : "/ask");
}

/** Carte d'Explorer : ouvre « Demande à Puffy », vide ou avec la saisie en cours. */
export function AskPuffyCard({ question }: { question?: string }) {
  const c = useColors();
  const title = question ? `Demander à Puffy : « ${question} »` : "Demande à Puffy";
  const detail = question
    ? "Il te répond à partir de tes cours."
    : "Pose une question sur l'e-commerce : Puffy te répond à partir de tes cours.";
  return (
    <Pressable
      onPress={() => openAsk(question)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${detail}`}
      style={({ pressed }) => [styles.card, { backgroundColor: pressed ? c.surface : c.tint, borderColor: c.primary }]}
    >
      <Puffy size={52} pose="reflechit" float={false} />
      <View style={styles.text}>
        <Txt variant="bodyBold" numberOfLines={2}>
          {title}
        </Txt>
        <Txt variant="caption" muted numberOfLines={2}>
          {detail}
        </Txt>
      </View>
      <SymbolView name="chevron.right" tintColor={c.primary} size={14} weight="bold" type="monochrome" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md, minHeight: 76 },
  text: { flex: 1, gap: 2 },
});
