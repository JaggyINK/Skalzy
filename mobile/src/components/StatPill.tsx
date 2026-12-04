import { memo } from "react";
import { StyleSheet, View } from "react-native";

import { FONT_SCALE, fonts, HIT } from "../theme/tokens";
import { Txt } from "./Txt";
import { Icon, type IconName } from "./Icon";

interface StatPillProps {
  icon: IconName;
  value: string | number;
  color: string;
  accessibilityLabel: string;
}

export const StatPill = memo(function StatPill({ icon, value, color, accessibilityLabel }: StatPillProps) {
  return (
    <View style={styles.pill} accessible accessibilityLabel={accessibilityLabel}>
      <Icon name={icon} size={24} />
      <Txt style={styles.value} color={color} maxFontSizeMultiplier={FONT_SCALE.compact}>
        {value}
      </Txt>
    </View>
  );
});

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: HIT, paddingHorizontal: 6 },
  value: { fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
});
