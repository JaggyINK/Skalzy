import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { ActionSheetIOS, Pressable, StyleSheet, Switch, View } from "react-native";

import { SegmentedControl } from "../../components/SegmentedControl";
import { Txt } from "../../components/Txt";
import { playSound } from "../../services/sounds";
import { levelLabel, LEVELS } from "../../lib/levelPath";
import { APPEARANCES, useSettings } from "../../store/settingsStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon } from "../../components/Icon";

/** Profil : niveau, apparence (Automatique / Clair / Sombre) et sons. */
export function PreferencesRows() {
  const c = useColors();
  const level = useSettings((s) => s.level);
  const setLevel = useSettings((s) => s.setLevel);
  const appearance = useSettings((s) => s.appearance);
  const setAppearance = useSettings((s) => s.setAppearance);
  const soundsEnabled = useSettings((s) => s.soundsEnabled);
  const setSoundsEnabled = useSettings((s) => s.setSoundsEnabled);

  return (
    <View style={[styles.list, { borderColor: c.line }]}>
      <Pressable
        onPress={() => pickLevel(level === null ? undefined : LEVELS.findIndex((l) => l.id === level), setLevel)}
        accessibilityRole="button"
        accessibilityLabel={`Ton niveau : ${level ? levelLabel(level) : "pas encore choisi"}`}
        accessibilityHint="Change le parcours recommandé dans l'onglet Modules"
        style={({ pressed }) => [styles.row, styles.firstRow, pressed && { backgroundColor: c.surface }]}
      >
        <Icon name="target" size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Ton niveau</Txt>
          <Txt variant="caption" muted>
            {level ? levelLabel(level) : "Pas encore choisi"}
          </Txt>
        </View>
        <SymbolView name="chevron.right" tintColor={c.muted} size={14} type="monochrome" />
      </Pressable>
      <View style={[styles.block, { borderTopColor: c.line }, styles.divided]}>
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

/** Feuille d'actions iOS native avec les 4 niveaux. */
function pickLevel(current: number | undefined, onPick: (level: (typeof LEVELS)[number]["id"]) => void) {
  void Haptics.selectionAsync();
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: "Ton niveau",
      message: "Il oriente le parcours recommandé dans l'onglet Modules.",
      options: [...LEVELS.map((l) => l.label), "Annuler"],
      cancelButtonIndex: LEVELS.length,
      disabledButtonIndices: current === undefined ? undefined : [current],
    },
    (index) => {
      const picked = LEVELS[index];
      if (picked) onPick(picked.id);
    },
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  block: { padding: space.lg, gap: space.md },
  divided: { borderTopWidth: StyleSheet.hairlineWidth },
  firstRow: { borderTopWidth: 0 },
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
