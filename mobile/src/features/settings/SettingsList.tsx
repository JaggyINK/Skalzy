import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { Children, Fragment, isValidElement, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { Icon, type IconName } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { FONT_SCALE, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface SettingsSectionProps {
  title: string;
  /** Rang de la section : décale son apparition (cascade). */
  index: number;
  footer?: string;
  children: ReactNode;
}

/** Section des Réglages : titre, groupe arrondi (lignes séparées par un filet), note facultative. */
export function SettingsSection({ title, index, footer, children }: SettingsSectionProps) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeInDown.delay(60 + Math.min(index, 8) * 45).springify().damping(18)} style={styles.section}>
      <Txt variant="label" muted accessibilityRole="header" style={styles.sectionTitle} maxFontSizeMultiplier={FONT_SCALE.compact}>
        {title}
      </Txt>
      <View style={[styles.group, { borderColor: c.line, backgroundColor: c.bg }]}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 && <View style={[styles.divider, { backgroundColor: c.line }]} />}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? (
        <Txt variant="caption" muted style={styles.footer}>
          {footer}
        </Txt>
      ) : null}
    </Animated.View>
  );
}

interface SettingsRowProps {
  icon?: IconName;
  title: string;
  detail?: string;
  onPress?: () => void;
  /** Élément à droite (interrupteur…). Par défaut, un chevron si la ligne est touchable. */
  accessory?: ReactNode;
  /** Lien externe (Réglages iOS, email) : flèche sortante au lieu du chevron. */
  external?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
}

/** Ligne des Réglages : icône 3D, titre, détail, chevron (ou accessoire). Cible d'au moins 56 pt. */
export function SettingsRow({ icon, title, detail, onPress, accessory, external, destructive, disabled, accessibilityHint }: SettingsRowProps) {
  const c = useColors();
  const tone = destructive ? c.errorDark : undefined;
  const content = (
    <>
      {icon && <Icon name={icon} size={30} />}
      <View style={styles.text}>
        <Txt variant="bodyBold" color={tone}>
          {title}
        </Txt>
        {detail ? (
          <Txt variant="caption" muted>
            {detail}
          </Txt>
        ) : null}
      </View>
      {accessory ??
        (onPress ? (
          <SymbolView name={external ? "arrow.up.right" : "chevron.right"} tintColor={c.muted} size={13} weight="semibold" type="monochrome" />
        ) : null)}
    </>
  );

  if (!onPress) {
    return (
      <View style={styles.row} accessible={!accessory} accessibilityLabel={detail ? `${title}. ${detail}` : title}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => {
        void Haptics.selectionAsync();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole={external ? "link" : "button"}
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surface }, disabled && styles.disabled]}
    >
      {content}
    </Pressable>
  );
}

/** Bloc libre dans un groupe (sélecteur de thème, contrôle segmenté…). */
export function SettingsBlock({ children }: { children: ReactNode }) {
  return <View style={styles.block}>{children}</View>;
}

const styles = StyleSheet.create({
  section: { gap: space.xs },
  sectionTitle: { paddingHorizontal: space.sm, textTransform: "uppercase", letterSpacing: 0.6 },
  group: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg + 30 + space.md },
  footer: { paddingHorizontal: space.sm },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm, minHeight: 56 },
  text: { flex: 1, gap: 1 },
  disabled: { opacity: 0.5 },
  block: { padding: space.lg, gap: space.md },
});
