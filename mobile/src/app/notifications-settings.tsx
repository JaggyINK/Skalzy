import * as Haptics from "expo-haptics";
import { router, useFocusEffect } from "expo-router";
import { useCallback } from "react";
import { ScrollView, StyleSheet, Switch, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Txt } from "../components/Txt";
import { KIND_META } from "../features/notifications/kinds";
import { useNotificationPermission } from "../features/notifications/useNotificationPermission";
import {
  formatMinutes,
  NOTIFICATION_KINDS,
  REMINDER_MAX_MINUTES,
  REMINDER_MIN_MINUTES,
  REMINDER_STEP_MINUTES,
} from "../lib/notifications/types";
import { refreshPermission } from "../services/notifications/session";
import { useNotifications } from "../store/notificationsStore";
import { fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Réglages des notifications : autorisation iOS, un interrupteur par type, heure du rappel. */
export default function NotificationsSettings() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const prefs = useNotifications((s) => s.prefs);
  const setKindEnabled = useNotifications((s) => s.setKindEnabled);
  const setReminderMinutes = useNotifications((s) => s.setReminderMinutes);
  const { status, canAskAgain, ask, openSettings } = useNotificationPermission();

  // L'autorisation a pu changer dans les Réglages iOS.
  useFocusEffect(
    useCallback(() => {
      void refreshPermission();
    }, []),
  );

  const step = (delta: number) => {
    const next = prefs.reminderMinutes + delta * REMINDER_STEP_MINUTES;
    if (next < REMINDER_MIN_MINUTES || next > REMINDER_MAX_MINUTES) return;
    void Haptics.selectionAsync();
    setReminderMinutes(next);
  };

  const granted = status === "granted";
  const time = formatMinutes(prefs.reminderMinutes);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.nav, { paddingTop: insets.top }]}>
        <IconButton symbol="chevron.left" onPress={() => router.back()} accessibilityLabel="Retour" />
        <Txt variant="heading" accessibilityRole="header">
          Notifications
        </Txt>
        <View style={styles.navSpacer} />
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        {!granted && (
          <View style={[styles.card, { backgroundColor: c.tint, borderColor: c.primary }]}>
            <Txt variant="bodyBold">{status === "denied" ? "Les notifications sont coupées dans iOS" : "Les rappels de Puffy sont éteints"}</Txt>
            <Txt variant="caption" muted>
              {status === "denied"
                ? "Pour les rallumer : Réglages iOS → Skalzy → Notifications. Tes choix ci-dessous sont gardés."
                : "Active-les pour garder ta série au chaud. Tu choisis quoi et quand juste en dessous."}
            </Txt>
            {status === "denied" && !canAskAgain ? (
              <Button label="Ouvrir les Réglages iOS" onPress={openSettings} />
            ) : (
              <Button label="Activer les notifications" onPress={() => void ask()} />
            )}
          </View>
        )}

        <View style={[styles.list, { borderColor: c.line }, !granted && styles.dimmed]}>
          {NOTIFICATION_KINDS.map((kind, i) => {
            const meta = KIND_META[kind];
            const enabled = prefs.enabled[kind];
            return (
              <View key={kind}>
                <View style={[styles.row, i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <Txt style={styles.icon}>{meta.icon}</Txt>
                  <View style={styles.flex}>
                    <Txt variant="bodyBold">{meta.label}</Txt>
                    <Txt variant="caption" muted>
                      {meta.caption}
                    </Txt>
                  </View>
                  <Switch
                    value={enabled}
                    onValueChange={(value) => setKindEnabled(kind, value)}
                    trackColor={{ true: c.primary, false: c.line }}
                    ios_backgroundColor={c.line}
                    accessibilityLabel={meta.label}
                    accessibilityHint={meta.caption}
                  />
                </View>
                {kind === "dailyReminder" && enabled && (
                  <View style={[styles.timeRow, { backgroundColor: c.surface }]}>
                    <Txt variant="body" style={styles.flex}>
                      Heure du rappel
                    </Txt>
                    <View
                      style={styles.stepper}
                      accessible
                      accessibilityRole="adjustable"
                      accessibilityLabel="Heure du rappel"
                      accessibilityValue={{ text: time }}
                      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
                      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === "increment" ? 1 : -1)}
                    >
                      <IconButton
                        symbol="minus.circle.fill"
                        size={26}
                        color={prefs.reminderMinutes > REMINDER_MIN_MINUTES ? c.accent : c.line}
                        onPress={() => step(-1)}
                        accessibilityLabel="30 minutes plus tôt"
                      />
                      <Txt style={styles.time}>{time}</Txt>
                      <IconButton
                        symbol="plus.circle.fill"
                        size={26}
                        color={prefs.reminderMinutes < REMINDER_MAX_MINUTES ? c.accent : c.line}
                        onPress={() => step(1)}
                        accessibilityLabel="30 minutes plus tard"
                      />
                    </View>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <Txt variant="caption" muted center>
          Jamais plus de 2 notifications par jour, et rien entre 22 h et 8 h.
        </Txt>
        {granted && (
          <Button label="Gérer dans les Réglages iOS" variant="ghost" onPress={openSettings} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm },
  navSpacer: { width: 44 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  list: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  dimmed: { opacity: 0.6 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 64 },
  icon: { fontSize: 24, lineHeight: 30, width: 30, textAlign: "center" },
  flex: { flex: 1 },
  timeRow: { flexDirection: "row", alignItems: "center", paddingLeft: space.lg + 30 + space.md, paddingRight: space.sm, minHeight: 56 },
  stepper: { flexDirection: "row", alignItems: "center" },
  time: { fontFamily: fonts.black, fontSize: 20, lineHeight: 26, minWidth: 64, textAlign: "center", fontVariant: ["tabular-nums"] },
});
