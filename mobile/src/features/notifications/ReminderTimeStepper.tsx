import * as Haptics from "expo-haptics";
import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import {
  formatMinutes,
  REMINDER_MAX_MINUTES,
  REMINDER_MIN_MINUTES,
  REMINDER_STEP_MINUTES,
} from "../../lib/notifications/types";
import { useNotifications } from "../../store/notificationsStore";
import { fonts } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Heure du rappel quotidien, par pas de 30 min (réglages des notifications, feuille Série). Réglable avec VoiceOver. */
export function ReminderTimeStepper() {
  const c = useColors();
  const minutes = useNotifications((s) => s.prefs.reminderMinutes);
  const setReminderMinutes = useNotifications((s) => s.setReminderMinutes);

  const step = useCallback(
    (delta: number) => {
      const next = minutes + delta * REMINDER_STEP_MINUTES;
      if (next < REMINDER_MIN_MINUTES || next > REMINDER_MAX_MINUTES) return;
      void Haptics.selectionAsync();
      setReminderMinutes(next);
    },
    [minutes, setReminderMinutes],
  );

  const time = formatMinutes(minutes);
  return (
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
        color={minutes > REMINDER_MIN_MINUTES ? c.accent : c.line}
        onPress={() => step(-1)}
        accessibilityLabel="30 minutes plus tôt"
      />
      <Txt style={styles.time}>{time}</Txt>
      <IconButton
        symbol="plus.circle.fill"
        size={26}
        color={minutes < REMINDER_MAX_MINUTES ? c.accent : c.line}
        onPress={() => step(1)}
        accessibilityLabel="30 minutes plus tard"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  stepper: { flexDirection: "row", alignItems: "center" },
  time: { fontFamily: fonts.black, fontSize: 20, lineHeight: 26, minWidth: 64, textAlign: "center", fontVariant: ["tabular-nums"] },
});
