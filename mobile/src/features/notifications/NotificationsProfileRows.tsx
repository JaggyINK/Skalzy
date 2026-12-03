import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { Txt } from "../../components/Txt";
import { formatMinutes, NOTIFICATION_KINDS } from "../../lib/notifications/types";
import { useNotifications } from "../../store/notificationsStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { useNotificationPermission } from "./useNotificationPermission";

/** Profil : accès aux réglages des notifications et, si iOS les a coupées, lien direct vers les Réglages. */
export function NotificationsProfileRows() {
  const c = useColors();
  const prefs = useNotifications((s) => s.prefs);
  const { status, openSettings } = useNotificationPermission();
  const active = NOTIFICATION_KINDS.filter((k) => prefs.enabled[k]).length;

  const caption =
    status === "granted"
      ? prefs.enabled.dailyReminder
        ? `Rappel à ${formatMinutes(prefs.reminderMinutes)} · ${active} type${active > 1 ? "s" : ""} activé${active > 1 ? "s" : ""}`
        : `${active} type${active > 1 ? "s" : ""} activé${active > 1 ? "s" : ""}`
      : status === "denied"
        ? "Coupées dans les Réglages iOS"
        : "Pas encore activées";

  return (
    <View style={[styles.list, { borderColor: c.line }]}>
      <Pressable
        onPress={() => router.push("/notifications-settings")}
        accessibilityRole="button"
        accessibilityLabel={`Notifications. ${caption}`}
        style={({ pressed }) => [styles.row, pressed && { backgroundColor: c.surface }]}
      >
        <Txt style={styles.icon}>🔔</Txt>
        <View style={styles.flex}>
          <Txt variant="bodyBold">Notifications</Txt>
          <Txt variant="caption" muted>
            {caption}
          </Txt>
        </View>
        <Txt variant="bodyBold" muted>
          ›
        </Txt>
      </Pressable>
      {status === "denied" && (
        <Pressable
          onPress={openSettings}
          accessibilityRole="link"
          style={({ pressed }) => [styles.row, { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: c.surface }]}
        >
          <Txt style={styles.icon}>⚙️</Txt>
          <Txt variant="body" style={styles.flex}>
            Ouvrir les Réglages iOS
          </Txt>
          <Txt variant="bodyBold" muted>
            ›
          </Txt>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, minHeight: 64 },
  icon: { fontSize: 24, lineHeight: 30 },
  flex: { flex: 1, paddingVertical: space.sm },
});
