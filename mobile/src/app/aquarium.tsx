import { router } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeOut, ZoomIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { AquariumScene } from "../features/puffy/AquariumScene";
import { HungerChip } from "../features/puffy/HungerChip";
import { CompanionActions } from "../features/puffy/PuffyHabitat";
import { usePuffyCompanion } from "../features/puffy/usePuffyCompanion";
import { AQUARIUM_ITEMS } from "../lib/puffy/aquarium";
import { usePuffy } from "../store/puffyStore";
import { radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";

/** Aquarium de Puffy en plein écran : tous les poissons et décors ; toucher Puffy = câlin. */
export default function AquariumScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const p = usePuffyCompanion({ inTank: true });
  const owned = usePuffy((s) => s.aquarium.length);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={styles.tank}>
        <AquariumScene>
          <View style={styles.center}>
            <Pressable onPress={p.pet} accessibilityRole="button" accessibilityLabel="Puffy" accessibilityHint="Fais-lui un câlin">
              <Puffy size={190} pose={p.pose} reactKey={p.react} />
            </Pressable>
          </View>
        </AquariumScene>
        <View style={[styles.top, { paddingTop: insets.top + space.xs }]}>
          <HungerChip hunger={p.hunger} />
          <IconButton symbol="xmark.circle.fill" size={30} onPress={() => router.back()} accessibilityLabel="Fermer l'aquarium" />
        </View>
      </View>

      <View style={[styles.panel, { backgroundColor: c.bg, paddingBottom: insets.bottom + space.md }]}>
        <Animated.View key={p.line} entering={ZoomIn.springify().damping(14)} exiting={FadeOut}>
          <Txt variant="caption" muted center accessibilityLiveRegion="polite">
            {p.line}
          </Txt>
        </Animated.View>
        <CompanionActions companion={p} />
        <Button
          label={`Décorer l'aquarium · ${owned}/${AQUARIUM_ITEMS.length}`}
          icon="gem"
          variant="secondary"
          onPress={() => router.push({ pathname: "/shop", params: { section: "aquarium" } })}
          accessibilityHint="Poissons et décors à acheter avec tes gemmes"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  tank: { flex: 1, overflow: "hidden", borderBottomLeftRadius: radius.lg, borderBottomRightRadius: radius.lg },
  center: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  top: { position: "absolute", left: space.md, right: space.md, top: 0, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  panel: { padding: space.lg, gap: space.sm },
});
