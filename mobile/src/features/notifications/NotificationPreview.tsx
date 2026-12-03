import { StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface NotificationPreviewProps {
  title: string;
  body: string;
}

/** Aperçu d'une bannière iOS, pour montrer à quoi ressemblera un rappel de Puffy. */
export function NotificationPreview({ title, body }: NotificationPreviewProps) {
  const c = useColors();
  return (
    <View
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}
      accessible
      accessibilityLabel={`Exemple de notification : ${title}. ${body}`}
    >
      <View style={[styles.icon, { backgroundColor: c.primary }]}>
        <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.iconText}>🐡</Txt>
      </View>
      <View style={styles.texts}>
        <View style={styles.meta}>
          <Txt style={styles.app} muted>
            SKALZY
          </Txt>
          <Txt style={styles.app} muted>
            maintenant
          </Txt>
        </View>
        <Txt style={styles.title} numberOfLines={1}>
          {title}
        </Txt>
        <Txt variant="caption" numberOfLines={2}>
          {body}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignSelf: "stretch",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: space.md,
  },
  icon: { width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  iconText: { fontSize: 22, lineHeight: 28 },
  texts: { flex: 1, gap: 1 },
  meta: { flexDirection: "row", justifyContent: "space-between" },
  app: { fontFamily: fonts.bold, fontSize: 11, lineHeight: 14, letterSpacing: 0.6 },
  title: { fontFamily: fonts.extrabold, fontSize: 15, lineHeight: 20 },
});
