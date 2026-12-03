import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { ChoiceTile, type TileState } from "../../../components/ChoiceTile";
import { IconButton } from "../../../components/IconButton";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { OrderExercise as OrderType } from "../../../types/content";
import { moveItem, shuffleNotInOrder } from "../engine/shuffle";
import type { ExerciseProps } from "./types";

interface Item {
  key: number;
  text: string;
}

/**
 * Remettre dans l'ordre : on touche les éléments mélangés pour les placer, on retouche pour les retirer.
 * Les flèches monter / descendre (et les actions VoiceOver du même nom) réordonnent sans geste.
 */
export function OrderExercise({ exercise, onChange, result }: ExerciseProps<OrderType>) {
  const c = useColors();
  // Mélange garanti différent de l'ordre correct. Les clés distinguent les doublons éventuels.
  const [pool] = useState<Item[]>(() =>
    shuffleNotInOrder(exercise.items.map((text, key) => ({ key, text }))),
  );
  const [placed, setPlaced] = useState<Item[]>([]);

  const update = (next: Item[]) => {
    setPlaced(next);
    onChange(next.length === pool.length ? { kind: "order", items: next.map((i) => i.text) } : null);
  };

  const place = (item: Item) => !result && update([...placed, item]);
  const remove = (item: Item) => !result && update(placed.filter((p) => p.key !== item.key));
  const move = (index: number, delta: -1 | 1) => !result && update(moveItem(placed, index, index + delta));

  const placedState = (item: Item, index: number): TileState => {
    if (!result) return "selected";
    return item.text === exercise.items[index] ? "correct" : "wrong";
  };

  const remaining = pool.filter((item) => !placed.some((p) => p.key === item.key));

  return (
    <View style={styles.root}>
      <Markdown variant="heading">{exercise.prompt}</Markdown>

      <View
        style={[styles.answer, { borderColor: c.line, backgroundColor: c.surface }]}
        accessibilityLabel={placed.length ? undefined : "Zone de réponse vide"}
        accessible={placed.length === 0}
      >
        {placed.length === 0 && (
          <Txt variant="caption" muted center>
            Touche les éléments dans le bon ordre
          </Txt>
        )}
        {placed.map((item, index) => (
          <Animated.View key={item.key} layout={LinearTransition.duration(180)} style={styles.placedRow}>
            <Txt variant="bodyBold" color={c.muted} style={styles.rank}>
              {index + 1}
            </Txt>
            <ChoiceTile
              style={styles.flex}
              compact
              label={item.text}
              accessibilityLabel={`Position ${index + 1} sur ${pool.length} : ${item.text}`}
              accessibilityHint={result ? undefined : "Retire cet élément. Actions : monter, descendre."}
              accessibilityActions={
                result
                  ? undefined
                  : [
                      ...(index > 0 ? [{ name: "moveUp", label: "Monter" }] : []),
                      ...(index < placed.length - 1 ? [{ name: "moveDown", label: "Descendre" }] : []),
                      { name: "activate", label: "Retirer" },
                    ]
              }
              onAccessibilityAction={(e) => {
                if (e.nativeEvent.actionName === "moveUp") move(index, -1);
                else if (e.nativeEvent.actionName === "moveDown") move(index, 1);
                else if (e.nativeEvent.actionName === "activate") remove(item);
              }}
              state={placedState(item, index)}
              disabled={!!result}
              onPress={() => remove(item)}
            />
            {!result && placed.length > 1 && (
              <View style={styles.arrows}>
                <IconButton
                  symbol="chevron.up"
                  size={18}
                  color={index > 0 ? c.accent : c.line}
                  disabled={index === 0}
                  onPress={() => move(index, -1)}
                  accessibilityLabel={`Monter ${item.text}`}
                />
                <IconButton
                  symbol="chevron.down"
                  size={18}
                  color={index < placed.length - 1 ? c.accent : c.line}
                  disabled={index === placed.length - 1}
                  onPress={() => move(index, 1)}
                  accessibilityLabel={`Descendre ${item.text}`}
                />
              </View>
            )}
          </Animated.View>
        ))}
      </View>

      <View style={styles.pool}>
        {remaining.map((item) => (
          <Animated.View key={item.key} layout={LinearTransition.duration(180)}>
            <ChoiceTile
              compact
              label={item.text}
              accessibilityHint="Place cet élément à la suite"
              disabled={!!result}
              onPress={() => place(item)}
            />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  answer: {
    minHeight: 72,
    borderRadius: radius.lg,
    borderWidth: 2,
    borderStyle: "dashed",
    padding: space.md,
    gap: space.sm,
    justifyContent: "center",
  },
  placedRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  rank: { width: 20, textAlign: "center" },
  flex: { flex: 1 },
  pool: { gap: space.sm },
  arrows: { flexDirection: "row" },
});
