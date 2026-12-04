import { StyleSheet, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import type { PuffyPose } from "../../mascot/getPuffy";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

/** Puffy et sa bulle : message contextuel (lu d'un seul tenant par VoiceOver). */
export function PuffySays({ pose, message }: { pose: PuffyPose; message: string }) {
  const c = useColors();
  return (
    <View style={styles.row} accessible accessibilityLabel={`Puffy : ${message}`}>
      <Puffy size={84} pose={pose} reactKey={message} />
      <Animated.View entering={FadeIn.delay(150)} style={[styles.bubble, { backgroundColor: c.tint }]}>
        <View style={[styles.tail, { backgroundColor: c.tint }]} />
        <Txt variant="bodyBold">{message}</Txt>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  bubble: { flex: 1, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm + 2 },
  tail: { position: "absolute", left: -5, top: "50%", marginTop: -6, width: 12, height: 12, borderRadius: 2, transform: [{ rotate: "45deg" }] },
});
