import { useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { type ComponentRef, useEffect, useMemo, useRef, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon, IconText } from "../components/Icon";
import { IconButton } from "../components/IconButton";
import { Markdown } from "../components/Markdown";
import { Puffy } from "../components/Puffy";
import { Txt } from "../components/Txt";
import { type Exchange, useAskPuffy } from "../features/ask/useAskPuffy";
import { useOpenGoalLesson } from "../features/goals/useOpenGoalLesson";
import { useReduceMotion } from "../hooks/useReduceMotion";
import { ASK_SUGGESTIONS, MAX_QUESTION_LENGTH } from "../lib/ask/prompt";
import type { LessonSource, ScoredPassage } from "../lib/ask/retrieve";
import { aiStatus } from "../services/ai";
import { FONT_SCALE, fonts, HIT, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { goBack } from "../features/navigation/goBack";

/** « Demande à Puffy » : questions sur les cours, réponses rédigées sur l'iPhone (ou passages des cours). */
export default function Ask() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const { exchanges, ask, busy } = useAskPuffy();
  const [draft, setDraft] = useState("");
  const scroll = useRef<ScrollViewInstance>(null);
  const onDevice = useMemo(() => aiStatus() === "available", []);

  // Question venue d'Explorer : posée une seule fois à l'ouverture.
  const askedFromParam = useRef(false);
  useEffect(() => {
    if (q && !askedFromParam.current) {
      askedFromParam.current = true;
      void ask(q);
    }
  }, [q, ask]);

  const top = useRef<ComponentRef<typeof View>>(null);
  const [sheetOffset, setSheetOffset] = useState(0);

  const send = (text: string) => {
    if (busy || !text.trim()) return;
    setDraft("");
    void ask(text);
  };

  return (
    // Feuille iOS décalée sous le haut de l'écran : KeyboardAvoidingView compare des coordonnées locales à
    // celles de l'écran ; le décalage mesuré est compensé, sinon le champ reste en partie sous le clavier.
    <KeyboardAvoidingView
      behavior="padding"
      keyboardVerticalOffset={sheetOffset}
      style={[styles.root, { backgroundColor: c.bg }]}
    >
      <View
        ref={top}
        style={styles.nav}
        onLayout={() => top.current?.measureInWindow((_x: number, y: number) => setSheetOffset(Math.max(0, y)))}
      >
        <View style={styles.navSpacer} />
        <Txt variant="heading" accessibilityRole="header">
          Demande à Puffy
        </Txt>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
      </View>

      <ScrollView
        ref={scroll}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="interactive"
        onContentSizeChange={() => scroll.current?.scrollToEnd({ animated: true })}
        contentContainerStyle={styles.scroll}
      >
        {exchanges.length === 0 ? (
          <Intro onDevice={onDevice} onSuggestion={send} />
        ) : (
          exchanges.map((e) => <ExchangeView key={e.id} exchange={e} />)
        )}
      </ScrollView>

      <View style={[styles.composer, { borderTopColor: c.line, backgroundColor: c.bg, paddingBottom: Math.max(insets.bottom, space.md) }]}>
        <View style={[styles.inputWrap, { backgroundColor: c.surface, borderColor: draft ? c.primary : c.line }]}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Pose ta question sur l'e-commerce…"
            placeholderTextColor={c.muted}
            style={[styles.input, { color: c.ink }]}
            maxLength={MAX_QUESTION_LENGTH}
            returnKeyType="send"
            submitBehavior="blurAndSubmit"
            onSubmitEditing={() => send(draft)}
            accessibilityLabel="Ta question pour Puffy"
          />
          <Pressable
            onPress={() => send(draft)}
            disabled={busy || !draft.trim()}
            accessibilityRole="button"
            accessibilityLabel="Envoyer la question"
            accessibilityState={{ disabled: busy || !draft.trim() }}
            style={styles.send}
          >
            <SymbolView
              name="arrow.up.circle.fill"
              size={30}
              type="monochrome"
              tintColor={busy || !draft.trim() ? c.line : c.primary}
            />
          </Pressable>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

function Intro({ onDevice, onSuggestion }: { onDevice: boolean; onSuggestion: (q: string) => void }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  return (
    <Animated.View entering={reduceMotion ? undefined : FadeIn.duration(300)} style={styles.intro}>
      <Puffy size={130} pose="reflechit" />
      <Txt variant="title" center>
        Une question ?
      </Txt>
      <Txt variant="body" muted center>
        Puffy cherche la réponse dans tes cours Skalzy et te dit dans quelle leçon approfondir.
      </Txt>
      <View style={[styles.privacy, { backgroundColor: c.surface }]}>
        <IconText icon="lock" iconSize={18} variant="caption" muted>
          {onDevice
            ? "Tout se passe sur ton iPhone, avec l'IA d'Apple : ta question n'est envoyée nulle part."
            : "Tout se passe sur ton iPhone : ta question n'est envoyée nulle part."}
        </IconText>
      </View>
      <View style={styles.suggestions}>
        {ASK_SUGGESTIONS.map((s, i) => (
          <Animated.View key={s} entering={reduceMotion ? undefined : FadeInDown.delay(120 + i * 60).springify().damping(16)}>
            <Pressable
              onPress={() => onSuggestion(s)}
              accessibilityRole="button"
              accessibilityLabel={`Demander : ${s}`}
              style={({ pressed }) => [styles.suggestion, { borderColor: c.line, backgroundColor: pressed ? c.surface : c.bg }]}
            >
              <Txt variant="bodyBold" style={styles.flex}>
                {s}
              </Txt>
              <SymbolView name="arrow.up.right" size={14} type="monochrome" tintColor={c.muted} />
            </Pressable>
          </Animated.View>
        ))}
      </View>
    </Animated.View>
  );
}

function ExchangeView({ exchange: e }: { exchange: Exchange }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const pose = e.thinking ? "reflechit" : e.kind === "noMatch" ? "oups" : "bravo";

  return (
    <View style={styles.exchange}>
      <Animated.View entering={reduceMotion ? undefined : FadeInDown.duration(250)} style={[styles.question, { backgroundColor: c.primary }]}>
        <Txt variant="bodyBold" color={c.onPrimary}>
          {e.question}
        </Txt>
      </Animated.View>

      <View style={styles.reply}>
        <Puffy size={44} pose={pose} float={false} accessibilityLabel="Puffy" />
        <Animated.View
          entering={reduceMotion ? undefined : FadeInDown.delay(80).duration(300)}
          style={[styles.bubble, { backgroundColor: c.surface, borderColor: c.line }]}
          accessibilityLiveRegion="polite"
        >
          {e.thinking ? (
            <Txt variant="body" muted>
              Puffy fouille dans tes cours…
            </Txt>
          ) : e.kind === "noMatch" ? (
            <Txt variant="body">
              Je n&apos;ai rien trouvé dans tes cours sur ce sujet. Essaie avec d&apos;autres mots, par exemple « marge », « fournisseur » ou « publicité TikTok ».
            </Txt>
          ) : e.kind === "answer" && e.answer ? (
            <>
              <Markdown>{e.answer}</Markdown>
              <Txt variant="caption" muted>
                Réponse rédigée par l&apos;IA d&apos;Apple sur ton iPhone, à partir de tes cours. Elle peut se tromper : vérifie dans la leçon.
              </Txt>
            </>
          ) : (
            <>
              {e.note ? (
                <Txt variant="caption" muted>
                  {e.note}
                </Txt>
              ) : null}
              {e.passages.slice(0, 3).map((p) => (
                <PassageCard key={p.passage.id} scored={p} />
              ))}
            </>
          )}
        </Animated.View>
      </View>

      {!e.thinking && e.kind === "answer" && e.sources.length > 0 && (
        <View style={styles.sources}>
          <Txt variant="label" muted>
            Pour aller plus loin
          </Txt>
          {e.sources.map((s) => (
            <SourceRow key={s.lessonId} source={s} />
          ))}
        </View>
      )}
    </View>
  );
}

function PassageCard({ scored: { passage: p } }: { scored: ScoredPassage }) {
  const c = useColors();
  return (
    <View style={[styles.passage, { borderColor: c.line, backgroundColor: c.bg }]}>
      {p.title ? <Txt variant="bodyBold">{p.title}</Txt> : null}
      <Txt variant="body">{p.text}</Txt>
      <SourceRow source={p} compact />
    </View>
  );
}

function SourceRow({ source, compact }: { source: LessonSource; compact?: boolean }) {
  const c = useColors();
  const { open, accessOf } = useOpenGoalLesson();
  const locked = accessOf(source.moduleId) === "paywall";
  return (
    <Pressable
      onPress={() => open(source.moduleId, source.lessonId)}
      accessibilityRole="button"
      accessibilityLabel={`Ouvrir la leçon ${source.lessonTitle}, module ${source.moduleTitle}${locked ? ", réservée à Skalzy Pro" : ""}`}
      style={({ pressed }) => [
        styles.source,
        compact ? styles.sourceCompact : { borderColor: c.line, backgroundColor: pressed ? c.surface : c.bg },
        compact && pressed && styles.pressed,
      ]}
    >
      <Icon name={locked ? "lock" : "books"} size={compact ? 20 : 28} />
      <View style={styles.flex}>
        <Txt variant={compact ? "caption" : "bodyBold"} color={compact ? c.accent : undefined} numberOfLines={2} maxFontSizeMultiplier={FONT_SCALE.compact}>
          {source.lessonTitle}
        </Txt>
        {!compact && (
          <Txt variant="caption" muted numberOfLines={1}>
            {source.moduleTitle}
          </Txt>
        )}
      </View>
      <SymbolView name="chevron.right" tintColor={c.muted} size={compact ? 11 : 14} type="monochrome" />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: space.sm, paddingTop: space.sm },
  navSpacer: { width: HIT },
  scroll: { padding: space.lg, paddingBottom: space.xl, gap: space.lg, flexGrow: 1 },
  intro: { alignItems: "center", gap: space.md, paddingTop: space.md },
  privacy: { borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm, alignSelf: "stretch" },
  suggestions: { alignSelf: "stretch", gap: space.sm, marginTop: space.sm },
  suggestion: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: HIT + 8,
  },
  exchange: { gap: space.sm },
  question: { alignSelf: "flex-end", maxWidth: "85%", borderRadius: radius.lg, borderBottomRightRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: space.sm },
  reply: { flexDirection: "row", alignItems: "flex-start", gap: space.sm },
  bubble: { flex: 1, borderWidth: 2, borderRadius: radius.lg, borderTopLeftRadius: radius.sm, padding: space.md, gap: space.sm },
  passage: { borderWidth: 1.5, borderRadius: radius.md, padding: space.md, gap: space.xs },
  sources: { gap: space.sm, paddingLeft: 44 + space.sm },
  source: { flexDirection: "row", alignItems: "center", gap: space.sm, borderWidth: 2, borderRadius: radius.md, padding: space.md, minHeight: HIT + 12 },
  sourceCompact: { borderWidth: 0, padding: 0, paddingTop: space.xs, minHeight: HIT },
  pressed: { opacity: 0.6 },
  composer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg, paddingTop: space.sm },
  inputWrap: { flexDirection: "row", alignItems: "center", borderWidth: 2, borderRadius: radius.pill, paddingLeft: space.md, minHeight: HIT + 6 },
  input: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, paddingVertical: 10 },
  send: { width: HIT + 4, height: HIT + 4, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
});
