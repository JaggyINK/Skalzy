import { router } from "expo-router";
import { type ReactNode } from "react";
import { ScrollView, type StyleProp, StyleSheet, View, type ViewStyle } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, type IconName } from "../../components/Icon";
import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Ferme la feuille (ou revient à l'accueil si elle a été ouverte par un lien). */
export function closeSheet() {
  if (router.canGoBack()) router.back();
  else router.replace("/learn");
}

interface SheetScaffoldProps {
  title: string;
  icon: IconName;
  children: ReactNode;
  /** Éléments posés par-dessus le contenu (feuille d'achat d'un pack). */
  overlay?: ReactNode;
}

/**
 * Feuille glissante (route en `formSheet`) : la poignée et le glissement vers le bas sont natifs (iOS),
 * avec en plus un bouton Fermer. Titre annoncé comme en-tête par VoiceOver, contenu défilant.
 */
export function SheetScaffold({ title, icon, children, overlay }: SheetScaffoldProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <>
      {/* react-native-screens (formSheet) cale la ScrollView sur la feuille : elle doit être enfant direct de
          l'écran, précédée d'un seul en-tête « non aplati » (collapsable={false}). Pas de vue englobante ici ;
          le fond vient de `contentStyle` (_layout). */}
      <View collapsable={false} style={[styles.header, { backgroundColor: c.bg }]}>
        <View style={styles.side} />
        <View style={styles.titleRow} accessible accessibilityRole="header" accessibilityLabel={title}>
          <Icon name={icon} size={26} />
          <Txt variant="heading" numberOfLines={1} maxFontSizeMultiplier={FONT_SCALE.title} style={styles.title}>
            {title}
          </Txt>
        </View>
        <View style={styles.side}>
          <IconButton symbol="xmark.circle.fill" size={28} onPress={closeSheet} accessibilityLabel="Fermer" />
        </View>
      </View>
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        {children}
        {overlay}
      </ScrollView>
    </>
  );
}

/** Bloc titré d'une feuille (titre lu comme en-tête par VoiceOver). */
export function SheetSection({ title, icon, children, style }: { title: string; icon?: IconName; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.section, style]}>
      <View style={styles.sectionTitle} accessible accessibilityRole="header" accessibilityLabel={title}>
        {icon && <Icon name={icon} size={20} />}
        <Txt variant="label" muted style={styles.flexShrink}>
          {title}
        </Txt>
      </View>
      {children}
    </View>
  );
}

/** Carte encadrée (fond du thème, bord fin). */
export function SheetCard({ children, style, tinted = false }: { children: ReactNode; style?: StyleProp<ViewStyle>; tinted?: boolean }) {
  const c = useColors();
  return <View style={[styles.card, { borderColor: c.line, backgroundColor: tinted ? c.surface : c.bg }, style]}>{children}</View>;
}

/** Ligne « icône, titre, détail » d'une explication. */
export function InfoRow({ icon, title, detail, value }: { icon: IconName; title: string; detail?: string; value?: string }) {
  const c = useColors();
  return (
    <View style={styles.infoRow} accessible accessibilityLabel={[title, value, detail].filter(Boolean).join(". ")}>
      <View style={[styles.infoIcon, { backgroundColor: c.surface }]}>
        <Icon name={icon} size={24} />
      </View>
      <View style={styles.flex}>
        <Txt variant="bodyBold">{title}</Txt>
        {detail ? (
          <Txt variant="caption" muted>
            {detail}
          </Txt>
        ) : null}
      </View>
      {value ? (
        <Txt variant="bodyBold" color={c.accent} style={styles.infoValue}>
          {value}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  flexShrink: { flexShrink: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm, paddingTop: space.lg, paddingBottom: space.xs },
  side: { width: 44, alignItems: "flex-end" },
  titleRow: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.xs + 2 },
  title: { flexShrink: 1 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.xl },
  section: { gap: space.sm },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: space.xs + 2 },
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  infoRow: { flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 48 },
  infoIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  infoValue: { maxWidth: "45%", textAlign: "right" },
});
