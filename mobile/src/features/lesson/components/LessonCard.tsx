import { StyleSheet, View } from "react-native";

import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { Card } from "../../../types/content";

const META: Record<Card["type"], { icon: string; label: string }> = {
  concept: { icon: "💡", label: "À savoir" },
  example: { icon: "🧪", label: "Exemple" },
  tip: { icon: "✨", label: "Astuce" },
  warning: { icon: "⚠️", label: "Attention" },
};

/** Carte d'explication affichée avant les exercices. */
export function LessonCard({ card }: { card: Card }) {
  const c = useColors();
  const meta = META[card.type];
  const tone =
    card.type === "warning"
      ? { bg: c.errorTint, border: c.error, label: c.errorDark }
      : card.type === "tip"
        ? { bg: c.tint, border: c.primary, label: c.accent }
        : { bg: c.bg, border: c.line, label: c.accent };

  return (
    <View style={[styles.card, { backgroundColor: tone.bg, borderColor: tone.border }]}>
      <Txt variant="label" color={tone.label}>
        {meta.icon} {meta.label}
      </Txt>
      {!!card.title && (
        <Txt variant="title" accessibilityRole="header">
          {card.title}
        </Txt>
      )}
      <Markdown>{card.body}</Markdown>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 2, borderBottomWidth: 5, padding: space.xl, gap: space.md },
});
