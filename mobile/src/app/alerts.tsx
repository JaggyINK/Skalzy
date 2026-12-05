import { useEffect, useState } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../components/IconButton";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { openAppPath } from "../features/notifications/openAppPath";
import { useNow } from "../hooks/useNow";
import { ALERT_ICONS, type AppAlert, formatRelative, withoutEmoji } from "../lib/alerts";
import { useAlerts } from "../store/alertsStore";
import { radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Icon } from "../components/Icon";
import { goBack } from "../features/navigation/goBack";

/** Centre d'alertes : événements récents (badges, parrainage, vies, vies illimitées). Tout est marqué lu à l'ouverture. */
export default function Alerts() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const alerts = useAlerts((s) => s.alerts);
  const markAllRead = useAlerts((s) => s.markAllRead);
  // Les points « non lu » restent visibles pendant cette visite.
  const [unreadIds] = useState(() => new Set(alerts.filter((a) => !a.read).map((a) => a.id)));

  useEffect(() => {
    markAllRead();
  }, [markAllRead]);

  const open = (alert: AppAlert) => {
    if (!alert.path) return;
    goBack();
    openAppPath(alert.path);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.nav}>
        <View style={styles.navSpacer} />
        <Txt variant="heading" accessibilityRole="header">
          Alertes
        </Txt>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
      </View>

      <FlatList
        data={alerts}
        keyExtractor={(a) => a.id}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xl }, alerts.length === 0 && styles.emptyList]}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Puffy size={140} pose="reflechit" />
            <Txt variant="heading" center>
              Rien de neuf pour l’instant
            </Txt>
            <Txt variant="body" muted center>
              Badges, filleuls, vies rechargées… Puffy te prévient ici dès qu’il se passe un truc.
            </Txt>
          </View>
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40).duration(300)}>
            <AlertRow alert={item} unread={unreadIds.has(item.id)} now={now} onPress={() => open(item)} />
          </Animated.View>
        )}
      />
    </View>
  );
}

function AlertRow({ alert, unread, now, onPress }: { alert: AppAlert; unread: boolean; now: number; onPress: () => void }) {
  const c = useColors();
  const when = formatRelative(alert.at, now);
  const title = withoutEmoji(alert.title);
  const body = withoutEmoji(alert.body);
  return (
    <Pressable
      onPress={onPress}
      disabled={!alert.path}
      accessibilityRole={alert.path ? "button" : "text"}
      accessibilityLabel={`${unread ? "Nouveau. " : ""}${title}. ${body}. ${when}`}
      style={({ pressed }) => [
        styles.row,
        { borderColor: unread ? c.primary : c.line, backgroundColor: unread ? c.tint : c.bg },
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: c.surface }]}>
        <Icon name={ALERT_ICONS[alert.kind]} size={32} />
      </View>
      <View style={styles.texts}>
        <Txt variant="bodyBold" numberOfLines={2}>
          {title}
        </Txt>
        <Txt variant="caption" muted>
          {body}
        </Txt>
        <Txt variant="caption" color={c.accent}>
          {when}
        </Txt>
      </View>
      {unread && <View style={[styles.dot, { backgroundColor: c.heart }]} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm, paddingTop: space.sm },
  navSpacer: { width: 44 },
  list: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  emptyList: { flexGrow: 1, justifyContent: "center" },
  empty: { alignItems: "center", gap: space.md, paddingHorizontal: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.md },
  pressed: { opacity: 0.85 },
  iconWrap: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center" },
  texts: { flex: 1, gap: 2 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
