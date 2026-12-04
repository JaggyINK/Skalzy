import { StyleSheet, View } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon, IconText } from "../../components/Icon";

/** Quêtes terminées pendant la session, sur l'écran de fin. */
export function QuestRewards({ quests }: { quests: readonly { title: string; reward: number }[] }) {
  const c = useColors();
  if (quests.length === 0) return null;
  return (
    <View style={styles.list}>
      {quests.map((q, i) => (
        <Animated.View
          key={q.title}
          entering={FadeInUp.delay(700 + i * 150).springify().damping(14)}
          style={[styles.chip, { backgroundColor: c.tint, borderColor: c.gem }]}
          accessible
          accessibilityLabel={`Quête terminée : ${q.title}. Plus ${q.reward} gemmes`}
        >
          <Icon name="check" size={20} />
          <Txt variant="caption" style={styles.title} numberOfLines={1}>
            {q.title}
          </Txt>
          <IconText icon="gem" iconSize={16} gap={3} trailing style={styles.reward} color={c.gem}>
            +{q.reward}
          </IconText>
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { alignSelf: "stretch", gap: space.xs },
  chip: { flexDirection: "row", alignItems: "center", gap: space.sm, borderWidth: 2, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 6 },
  title: { flex: 1, fontFamily: fonts.bold },
  reward: { fontFamily: fonts.black, fontSize: 14, lineHeight: 19 },
});
