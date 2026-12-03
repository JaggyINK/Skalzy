import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ChoiceTile, type TileState } from "../../../components/ChoiceTile";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { FONT_SCALE, fonts, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { MatchExercise as MatchType } from "../../../types/content";
import { isValidPair } from "../engine/grading";
import { shuffle } from "../engine/shuffle";
import type { ExerciseProps } from "./types";

interface Tile {
  key: number;
  text: string;
}

type Side = "left" | "right";

/**
 * Associer des paires. Les deux colonnes sont mélangées indépendamment ; chaque tuile
 * de droite est distincte même si son texte se répète. La correction compare les textes.
 */
export function MatchExercise({ exercise, onChange, result }: ExerciseProps<MatchType>) {
  const c = useColors();
  const [left] = useState<Tile[]>(() => shuffle(exercise.pairs.map(([text], key) => ({ key, text }))));
  const [right] = useState<Tile[]>(() => shuffle(exercise.pairs.map(([, text], key) => ({ key, text }))));
  /** Paires formées : clé gauche -> clé droite, dans l'ordre de création. */
  const [links, setLinks] = useState<[number, number][]>([]);
  const [pending, setPending] = useState<{ side: Side; key: number } | null>(null);

  const linkIndexOf = (side: Side, key: number) => links.findIndex(([l, r]) => (side === "left" ? l : r) === key);

  const commit = (next: [number, number][]) => {
    setLinks(next);
    setPending(null);
    if (next.length === exercise.pairs.length) {
      const text = (side: Tile[], key: number) => side.find((t) => t.key === key)?.text ?? "";
      onChange({ kind: "match", pairs: next.map(([l, r]) => [text(left, l), text(right, r)]) });
    } else {
      onChange(null);
    }
  };

  const tap = (side: Side, key: number) => {
    if (result) return;
    const existing = linkIndexOf(side, key);
    if (existing !== -1) {
      // Retoucher une tuile déjà associée défait la paire.
      commit(links.filter((_, i) => i !== existing));
      return;
    }
    if (!pending || pending.side === side) {
      setPending(pending?.key === key && pending.side === side ? null : { side, key });
      return;
    }
    const pair: [number, number] = side === "left" ? [key, pending.key] : [pending.key, key];
    commit([...links, pair]);
  };

  const stateOf = (side: Side, key: number): TileState => {
    const index = linkIndexOf(side, key);
    if (result && index !== -1) {
      const [l, r] = links[index];
      const pair: [string, string] = [left.find((t) => t.key === l)!.text, right.find((t) => t.key === r)!.text];
      return isValidPair(exercise, pair) ? "correct" : "wrong";
    }
    if (pending?.side === side && pending.key === key) return "selected";
    if (index !== -1) return "dimmed";
    return "idle";
  };

  const renderColumn = (side: Side, tiles: Tile[]) => (
    <View style={styles.column}>
      {tiles.map((tile) => {
        const index = linkIndexOf(side, tile.key);
        return (
          <ChoiceTile
            key={tile.key}
            compact
            state={stateOf(side, tile.key)}
            disabled={!!result}
            onPress={() => tap(side, tile.key)}
            accessibilityLabel={index === -1 ? tile.text : `${tile.text}, paire ${index + 1}`}
            accessibilityHint={index === -1 ? "Sélectionne pour former une paire" : "Défait la paire"}
          >
            <View style={styles.tileRow}>
              {index !== -1 && (
                <View style={[styles.number, { backgroundColor: c.primary }]}>
                  <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.numberText} color={c.onPrimary}>
                    {index + 1}
                  </Txt>
                </View>
              )}
              <Txt variant="caption" style={styles.flex}>
                {tile.text}
              </Txt>
            </View>
          </ChoiceTile>
        );
      })}
    </View>
  );

  return (
    <View style={styles.root}>
      <Markdown variant="heading">{exercise.prompt}</Markdown>
      <Txt variant="caption" muted>
        Touche un élément à gauche puis son partenaire à droite.
      </Txt>
      <View style={styles.columns}>
        {renderColumn("left", left)}
        {renderColumn("right", right)}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  columns: { flexDirection: "row", gap: space.md },
  column: { flex: 1, gap: space.sm },
  tileRow: { flexDirection: "row", alignItems: "center", gap: space.sm },
  number: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  numberText: { fontFamily: fonts.black, fontSize: 12, lineHeight: 16 },
  flex: { flex: 1 },
});
