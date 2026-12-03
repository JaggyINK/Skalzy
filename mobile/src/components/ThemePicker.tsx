import * as Haptics from "expo-haptics";
import { StyleSheet, View } from "react-native";

import { useSettings } from "../store/settingsStore";
import { getTheme, THEME_IDS } from "../theme/themes";
import { fonts, radius } from "../theme/tokens";
import { useColorSchemeSetting } from "../theme/useTheme";
import { Pressable3D } from "./Pressable3D";
import { Puffy } from "./Puffy";
import { Txt } from "./Txt";

interface ThemePickerProps {
  puffySize?: number;
}

/** Grille 2×2 des thèmes, chacun avec Puffy à sa couleur. Le choix s'applique en direct. */
export function ThemePicker({ puffySize = 92 }: ThemePickerProps) {
  const themeId = useSettings((s) => s.themeId);
  const setTheme = useSettings((s) => s.setTheme);
  const scheme = useColorSchemeSetting();

  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {THEME_IDS.map((id) => {
        const theme = getTheme(id, scheme);
        const selected = id === themeId;
        const t = theme.colors;
        const accent = t.progress;
        return (
          <View key={id} style={styles.cell}>
            <Pressable3D
              accessibilityRole="radio"
              accessibilityLabel={`Thème ${theme.name}`}
              accessibilityState={{ selected }}
              onPress={() => {
                void Haptics.selectionAsync();
                setTheme(id);
              }}
              face={selected ? t.tint : t.bg}
              edge={selected ? t.primaryDark : t.line}
              border={selected ? t.primary : t.line}
              borderWidth={selected ? 3 : 2}
              borderRadius={radius.lg}
              faceStyle={styles.face}
            >
              <Puffy theme={id} size={puffySize} float={selected} />
              <View style={styles.nameRow}>
                <View style={[styles.swatch, { backgroundColor: accent, borderColor: t.ink }]} />
                <Txt style={styles.name} color={t.ink} numberOfLines={1}>
                  {theme.name}
                </Txt>
              </View>
            </Pressable3D>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "50%", padding: 6 },
  face: { alignItems: "center", paddingVertical: 12, paddingHorizontal: 8, gap: 6 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  name: { fontFamily: fonts.extrabold, fontSize: 15 },
});
