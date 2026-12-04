import * as Haptics from "expo-haptics";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeInDown, LinearTransition, ZoomIn } from "react-native-reanimated";

import { Button } from "../../../components/Button";
import { ChoiceTile } from "../../../components/ChoiceTile";
import { Markdown } from "../../../components/Markdown";
import { Txt } from "../../../components/Txt";
import { readableOn } from "../../../theme/contrast";
import { FONT_SCALE, fonts, radius, space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { BuilderGame } from "../../../types/content";
import { ContextCard } from "../../lesson/exercises/ContextCard";
import { shuffle } from "../../lesson/engine/shuffle";
import { gradeBuilder } from "../engine/builder";
import type { GameProps } from "./types";
import { Icon, IconText } from "../../../components/Icon";

/** Assemble : choisir la bonne pièce pour chaque case, puis correction case par case. */
export function BuilderGameView({ game, onFinish }: GameProps<BuilderGame>) {
  const c = useColors();
  // Options mélangées une fois par case ; la correction compare les textes.
  const options = useMemo(() => game.slots.map((slot) => shuffle(slot.options)), [game.slots]);
  const [chosen, setChosen] = useState<(string | null)[]>(() => game.slots.map(() => null));
  const [active, setActive] = useState(0);
  const [verdicts, setVerdicts] = useState<boolean[] | null>(null);
  const allFilled = chosen.every((x) => x !== null);

  const pick = (text: string) => {
    if (verdicts) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const next = chosen.slice();
    next[active] = text;
    setChosen(next);
    const nextEmpty = next.findIndex((x, i) => x === null && i !== active);
    if (nextEmpty !== -1) setActive(nextEmpty);
  };

  const check = () => {
    const result = gradeBuilder(game, chosen);
    const ok = result.every(Boolean);
    void Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    setVerdicts(result);
  };

  const correctCount = verdicts?.filter(Boolean).length ?? 0;

  return (
    <View style={styles.root}>
      <ContextCard text={game.context} />

      <View style={[styles.assembly, { borderColor: c.line, backgroundColor: c.surface }]}>
        {game.slots.map((slot, i) => {
          const value = chosen[i];
          const verdict = verdicts?.[i];
          const isActive = !verdicts && i === active;
          const border = verdict === true ? c.progress : verdict === false ? c.error : isActive ? c.primary : c.line;
          return (
            <Animated.View key={slot.label} layout={LinearTransition.springify().damping(16)}>
              <Pressable
                onPress={() => !verdicts && setActive(i)}
                accessibilityRole="button"
                accessibilityState={{ selected: isActive }}
                accessibilityLabel={`${slot.label} : ${value ?? "vide"}${verdict === undefined ? "" : verdict ? ", correct" : ", à revoir"}`}
                style={[
                  styles.slot,
                  {
                    borderColor: border,
                    backgroundColor: verdict === true ? c.tint : verdict === false ? c.errorTint : c.bg,
                    borderStyle: value ? "solid" : "dashed",
                  },
                ]}
              >
                <View style={styles.slotHead}>
                  {verdict !== undefined ? (
                    <Icon name={verdict ? "check" : "cross"} size={24} />
                  ) : (
                    <View style={[styles.slotNum, { backgroundColor: border }]}>
                      <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.slotNumText} color={isActive ? readableOn(border) : c.muted}>
                        {i + 1}
                      </Txt>
                    </View>
                  )}
                  <Txt variant="label" muted style={styles.flex}>
                    {slot.label}
                  </Txt>
                </View>
                {value ? (
                  <Animated.View key={value} entering={ZoomIn.springify().damping(12)}>
                    <Txt variant="body">{value}</Txt>
                  </Animated.View>
                ) : (
                  <Txt variant="caption" muted>
                    {isActive ? "Choisis une pièce ci-dessous" : "Touche pour remplir"}
                  </Txt>
                )}
                {verdict === false && (
                  <Animated.View entering={FadeInDown} style={styles.fix}>
                    <Txt variant="caption" color={c.errorDark}>
                      Meilleure pièce : {slot.options[slot.answer]}
                    </Txt>
                  </Animated.View>
                )}
                {verdict !== undefined && (
                  <Animated.View entering={FadeInDown.delay(100)}>
                    <Markdown variant="caption">{slot.why}</Markdown>
                  </Animated.View>
                )}
              </Pressable>
            </Animated.View>
          );
        })}
      </View>

      {verdicts ? (
        <Animated.View entering={FadeInDown} style={styles.footer}>
          {correctCount === game.slots.length ? (
            <IconText icon="puzzle" iconSize={28} variant="heading" center color={c.accent}>
              Assemblage parfait !
            </IconText>
          ) : (
            <Txt variant="heading" center>
              {`${correctCount} / ${game.slots.length} pièces justes`}
            </Txt>
          )}
          <Button
            label="Terminer"
            onPress={() =>
              onFinish({ score: correctCount / game.slots.length, summary: `${correctCount} / ${game.slots.length} pièces justes` })
            }
          />
        </Animated.View>
      ) : (
        <>
          <Txt variant="label" color={c.accent}>
            Pièces pour « {game.slots[active].label} »
          </Txt>
          <View style={styles.options}>
            {options[active].map((text, j) => (
              <Animated.View key={`${active}-${j}`} entering={FadeInDown.delay(j * 60)}>
                <ChoiceTile
                  label={text}
                  state={chosen[active] === text ? "selected" : "idle"}
                  onPress={() => pick(text)}
                  accessibilityHint={`Place cette pièce dans « ${game.slots[active].label} »`}
                />
              </Animated.View>
            ))}
          </View>
          <Button label="Vérifier l'assemblage" onPress={check} disabled={!allFilled} />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  assembly: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  slot: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 6, minHeight: 64 },
  slotHead: { flexDirection: "row", alignItems: "center", gap: space.sm },
  slotNum: { width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  slotNumText: { fontFamily: fonts.black, fontSize: 12, lineHeight: 16 },
  flex: { flex: 1 },
  fix: { marginTop: 2 },
  options: { gap: space.sm },
  footer: { gap: space.md },
});
