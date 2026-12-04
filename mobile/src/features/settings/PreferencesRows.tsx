import { StyleSheet, Switch, View } from "react-native";

import { SegmentedControl } from "../../components/SegmentedControl";
import { Txt } from "../../components/Txt";
import { playSound } from "../../services/sounds";
import { APPEARANCES, useSettings } from "../../store/settingsStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

/** Profil : apparence (Automatique / Clair / Sombre) et sons. */
export function PreferencesRows() {
  const c = useColors();
  const appearance = useSettings((s) => s.appearance);
  const setAppearance = useSettings((s) => s.setAppearance);
  const soundsEnabled = useSettings((s) => s.soundsEnabled);
  const setSoundsEnabled = useSettings((s) => s.setSoundsEnabled);

  return (
    <View style={[styles.list, { borderColor: c.line }]}>
      <View style={styles.block}>
        <View style={styles.titleRow}>
          <Icon name="moon" size={32} />
          <View style={styles.flex}>
            <Txt variant="bodyBold">Apparence</Txt>
            <Txt variant="caption" muted>
              {appearance === "auto" ? "Suit le réglage de ton iPhone" : appearance === "dark" ? "Toujours sombre" : "Toujours clair"}
            </Txt>
          </View>
        </View>
        <SegmentedControl options={APPEARANCES} value={appearance} onChange={setAppearance} accessibilityLabel="Apparence" />
      </View>
      <View style={[styles.row, { borderTopColor: c.line }]}>
        <Icon name={soundsEnabled ? "sound-on" : "sound-off"} size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Sons</Txt>
          <Txt variant="caption" muted>
            Muets en mode silencieux, sans couper ta musique
          </Txt>
        </View>
        <Switch
          value={soundsEnabled}
          onValueChange={(value) => {
            setSoundsEnabled(value);
            if (value) playSound("tap");
          }}
          trackColor={{ true: c.primary, false: c.line }}
          ios_backgroundColor={c.line}
          accessibilityLabel="Sons"
          accessibilityHint="Active ou coupe les sons de l'app"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  block: { padding: space.lg, gap: space.md },
  titleRow: { flexDirection: "row", alignItems: "center", gap: space.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    minHeight: 64,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1, paddingVertical: space.sm },
});
