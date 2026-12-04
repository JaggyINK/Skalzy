import { memo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";

import { ChoiceTile } from "../../components/ChoiceTile";
import { Icon } from "../../components/Icon";
import { Txt } from "../../components/Txt";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { type Level, LEVELS } from "../../lib/levelPath";
import { space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

interface LevelPickerProps {
  value: Level | null;
  onChange: (level: Level) => void;
  /** Décalage de départ de la cascade (ms), pour s'enchaîner avec un titre animé. */
  delay?: number;
}

/** Choix du niveau (« Je pars de zéro »… « Je veux passer à l'échelle ») : onboarding et onglet Modules. */
export const LevelPicker = memo(function LevelPicker({ value, onChange, delay = 0 }: LevelPickerProps) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  return (
    <View style={styles.list} accessibilityRole="radiogroup" accessibilityLabel="Ton niveau">
      {LEVELS.map((level, i) => {
        const selected = value === level.id;
        return (
          <Animated.View
            key={level.id}
            entering={reduceMotion ? undefined : FadeInDown.delay(delay + i * 70).springify().damping(16)}
          >
            <ChoiceTile
              state={selected ? "selected" : "idle"}
              onPress={() => onChange(level.id)}
              accessibilityLabel={`${level.label}. ${level.description}`}
            >
              <View style={styles.row}>
                <View style={[styles.iconDisc, { backgroundColor: selected ? c.bg : c.surface }]}>
                  <Icon name={level.icon} size={30} />
                </View>
                <View style={styles.text}>
                  <Txt variant="bodyBold" maxFontSizeMultiplier={1.6}>
                    {level.label}
                  </Txt>
                  <Txt variant="caption" muted maxFontSizeMultiplier={1.6}>
                    {level.description}
                  </Txt>
                </View>
              </View>
            </ChoiceTile>
          </Animated.View>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  list: { gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.md },
  iconDisc: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, gap: 2 },
});
