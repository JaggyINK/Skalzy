// Accès aux Outils de test depuis le Profil : section en bas (si disponibles) et appui long de 2 s sur la version.
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { TEST_TOOLS_ENABLED } from "../../lib/testTools";
import { useIsTestPro, useTestModulesUnlocked } from "../../store/entitlementsStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { appVersionLabel } from "./actions";
import { Icon } from "../../components/Icon";

const LONG_PRESS_MS = 2_000;
const VERSION = appVersionLabel();

const openTestTools = () => router.push("/test-tools");

/** Section « Outils de test » du Profil (rien quand ils ne sont pas disponibles). */
export function TestToolsProfileSection() {
  const c = useColors();
  const testPro = useIsTestPro();
  const modulesUnlocked = useTestModulesUnlocked();
  if (!TEST_TOOLS_ENABLED) return null;
  const active = [testPro && "Pro (test)", modulesUnlocked && "modules ouverts"].filter(Boolean).join(" · ");

  return (
    <>
      <Txt variant="heading" accessibilityRole="header">
        Outils de test
      </Txt>
      <Pressable
        onPress={openTestTools}
        accessibilityRole="button"
        accessibilityHint="Ouvre le menu de test"
        style={({ pressed }) => [styles.row, { borderColor: c.line, borderStyle: "dashed" }, pressed && { backgroundColor: c.surface }]}
      >
        <Icon name="tools" size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Outils de test</Txt>
          <Txt variant="caption" muted>
            {active ? `Actif : ${active}` : "Pro simulé, vies, série, mini-jeux, nouveau départ…"}
          </Txt>
        </View>
        <Txt variant="bodyBold" muted>
          ›
        </Txt>
      </Pressable>
    </>
  );
}

/** Version de l'app en bas du Profil. Appui long de 2 s : Outils de test (s'ils sont disponibles). */
export function AppVersion() {
  const c = useColors();
  const onLongPress = TEST_TOOLS_ENABLED
    ? () => {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        openTestTools();
      }
    : undefined;
  return (
    <Pressable
      onLongPress={onLongPress}
      delayLongPress={LONG_PRESS_MS}
      accessibilityRole="text"
      accessibilityLabel={`Skalzy version ${VERSION}`}
      accessibilityActions={TEST_TOOLS_ENABLED ? [{ name: "longpress", label: "Ouvrir les outils de test" }] : undefined}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === "longpress" && onLongPress?.()}
      hitSlop={8}
      style={styles.version}
    >
      <Txt variant="caption" color={c.muted} center>
        Skalzy {VERSION}
      </Txt>
    </Pressable>
  );
}

/** Pastille « Pro (test) » sur la carte Pro du Profil. */
export function TestProBadge() {
  const c = useColors();
  const testPro = useIsTestPro();
  if (!testPro) return null;
  return (
    <View style={[styles.badge, { backgroundColor: c.inverseBg }]} accessible accessibilityLabel="Pro de test, simulé">
      <Txt variant="label" color={c.inverseInk}>
        Pro (test)
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg, minHeight: 64 },
  flex: { flex: 1 },
  version: { alignSelf: "center", paddingVertical: space.sm, paddingHorizontal: space.lg },
  badge: { alignSelf: "flex-start", borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 3, marginTop: 2 },
});
