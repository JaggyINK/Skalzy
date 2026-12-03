import { StyleSheet, View } from "react-native";

import { Markdown } from "../../../components/Markdown";
import { radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";

/** Encadré de mise en situation (scénario, calcul). */
export function ContextCard({ text }: { text: string }) {
  const c = useColors();
  return (
    <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
      <Markdown>{text}</Markdown>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, padding: space.lg },
});
