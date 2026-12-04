import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useDeferredValue, useMemo, useState } from "react";
import { FlatList, Keyboard, Pressable, ScrollView, StyleSheet, TextInput, useWindowDimensions, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ModuleArt } from "../../components/ModuleArt";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { AskPuffyCard } from "../../features/ask/AskPuffyCard";
import { GoalCard } from "../../features/goals/GoalCard";
import { useReduceMotion } from "../../hooks/useReduceMotion";
import { looksLikeQuestion } from "../../lib/ask";
import { GOALS, goalProgress } from "../../lib/goals";
import { type MatchField, searchModules, type SearchResult } from "../../lib/search";
import { SEARCH_INDEX } from "../../lib/searchIndex";
import { useProgress } from "../../store/progressStore";
import { FONT_SCALE, fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

const FIELD_LABEL: Record<MatchField, string> = {
  title: "Module",
  description: "Description",
  topic: "Thème",
  lesson: "Leçon",
};

const SUGGESTIONS = ["TikTok", "marge", "niche", "Shopify", "ROAS", "IA", "persona", "TVA"];

export default function Explore() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { q } = useLocalSearchParams<{ q?: string }>();
  const [query, setQuery] = useState(q ?? "");
  const deferred = useDeferredValue(query);
  const results = useMemo(() => searchModules(SEARCH_INDEX, deferred), [deferred]);
  const hasQuery = deferred.trim().length > 0;
  const askable = looksLikeQuestion(deferred);

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + space.sm }]}>
      <Txt variant="title" style={styles.title} accessibilityRole="header">
        Explorer
      </Txt>
      <View style={[styles.searchBar, { backgroundColor: c.surface, borderColor: query ? c.primary : c.line }]}>
        <SymbolView name="magnifyingglass" tintColor={c.muted} size={18} type="monochrome" />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Un module, une leçon, un sujet…"
          placeholderTextColor={c.muted}
          style={[styles.input, { color: c.ink }]}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="never"
          accessibilityLabel="Rechercher dans les modules"
        />
        {query.length > 0 && (
          <Pressable
            onPress={() => setQuery("")}
            accessibilityRole="button"
            accessibilityLabel="Effacer la recherche"
            style={styles.clear}
          >
            <SymbolView name="xmark.circle.fill" tintColor={c.muted} size={18} type="monochrome" />
          </Pressable>
        )}
      </View>

      {!hasQuery ? (
        <GoalsHome onSuggestion={setQuery} />
      ) : results.length === 0 ? (
        <Animated.View entering={FadeIn} style={styles.empty}>
          <Puffy size={150} pose="reflechit" />
          <Txt variant="heading" center>
            Hmm, rien sur « {deferred.trim()} »
          </Txt>
          <Txt variant="body" muted center>
            Essaie un autre mot : « pub », « fournisseur », « prix »… ou pose ta question à Puffy.
          </Txt>
          <View style={styles.emptyAsk}>
            <AskPuffyCard question={deferred.trim()} />
          </View>
        </Animated.View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(r) => r.module.id}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={Keyboard.dismiss}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <View style={styles.listHead}>
              {askable && <AskPuffyCard question={deferred.trim()} />}
              <Txt variant="caption" muted accessibilityLiveRegion="polite">
                {results.length} module{results.length > 1 ? "s" : ""}
              </Txt>
            </View>
          }
          renderItem={({ item, index }) => <ResultRow result={item} index={index} />}
        />
      )}
    </View>
  );
}

/** Contenu sans recherche : grille « Par objectif » puis idées de recherche compactes. */
function GoalsHome({ onSuggestion }: { onSuggestion: (s: string) => void }) {
  const c = useColors();
  const reduceMotion = useReduceMotion();
  const completedLessons = useProgress((s) => s.completedLessons);
  const { fontScale } = useWindowDimensions();
  // Grands textes : une seule colonne pour garder des cartes lisibles.
  const columns = fontScale > FONT_SCALE.compact ? 1 : 2;
  const rows = useMemo(() => {
    const out: (typeof GOALS)[number][][] = [];
    for (let i = 0; i < GOALS.length; i += columns) out.push(GOALS.slice(i, i + columns));
    return out;
  }, [columns]);
  const openGoal = useCallback((id: string) => router.push({ pathname: "/goal/[id]", params: { id } }), []);

  return (
    <ScrollView keyboardShouldPersistTaps="handled" onScrollBeginDrag={Keyboard.dismiss} contentContainerStyle={styles.home}>
      <Animated.View entering={reduceMotion ? undefined : FadeInDown.springify().damping(16)}>
        <AskPuffyCard />
      </Animated.View>
      <View style={styles.sectionHead}>
        <Txt variant="heading" accessibilityRole="header">
          Par objectif
        </Txt>
        <Txt variant="caption" muted>
          Des leçons choisies dans plusieurs modules, dans le bon ordre.
        </Txt>
      </View>
      <View style={styles.grid}>
        {rows.map((row, r) => (
          <View key={row[0].id} style={styles.gridRow}>
            {row.map((goal, k) => {
              const { done, total } = goalProgress(goal, completedLessons);
              const index = r * columns + k;
              return (
                <Animated.View
                  key={goal.id}
                  style={styles.cell}
                  entering={reduceMotion ? undefined : FadeInDown.delay(Math.min(index, 10) * 55).springify().damping(16)}
                >
                  <GoalCard goal={goal} done={done} total={total} reduceMotion={reduceMotion} onPress={openGoal} />
                </Animated.View>
              );
            })}
            {row.length < columns && <View style={styles.cell} />}
          </View>
        ))}
      </View>

      <View style={styles.suggestions}>
        <Txt variant="label" muted accessibilityRole="header">
          Idées de recherche
        </Txt>
        <View style={styles.chips}>
          {SUGGESTIONS.map((s) => (
            <Pressable
              key={s}
              onPress={() => onSuggestion(s)}
              accessibilityRole="button"
              accessibilityLabel={`Rechercher ${s}`}
              hitSlop={{ top: 4, bottom: 4 }}
              style={({ pressed }) => [styles.chip, { borderColor: c.line, backgroundColor: pressed ? c.surface : c.bg }]}
            >
              <Txt variant="caption" style={styles.chipText} maxFontSizeMultiplier={FONT_SCALE.compact}>
                {s}
              </Txt>
            </Pressable>
          ))}
        </View>
      </View>
    </ScrollView>
  );
}

function ResultRow({ result, index }: { result: SearchResult; index: number }) {
  const c = useColors();
  const { module, field, excerpt } = result;
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 8) * 40)}>
      <Pressable
        onPress={() => router.push({ pathname: "/module/[id]", params: { id: module.id } })}
        accessibilityRole="button"
        accessibilityLabel={`${module.title}. ${field === "title" ? "" : `${FIELD_LABEL[field]} : ${excerpt}`}`}
        style={({ pressed }) => [styles.row, { borderColor: c.line, backgroundColor: pressed ? c.surface : c.bg }]}
      >
        <ModuleArt module={module} size={52} />
        <View style={styles.flex}>
          <Txt variant="bodyBold" numberOfLines={1}>
            {module.title}
          </Txt>
          <Txt variant="caption" muted numberOfLines={2}>
            {field === "title" ? module.description : `${FIELD_LABEL[field]} · ${excerpt}`}
          </Txt>
        </View>
        <SymbolView name="chevron.right" tintColor={c.muted} size={14} type="monochrome" />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  title: { paddingHorizontal: space.lg, marginBottom: space.md },
  searchBar: {
    marginHorizontal: space.lg,
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: HIT + 6,
  },
  input: { flex: 1, fontFamily: fonts.semibold, fontSize: 17, paddingVertical: 10 },
  clear: { width: HIT, height: HIT, alignItems: "center", justifyContent: "center" },
  home: { padding: space.lg, paddingBottom: space.xxl * 2, gap: space.lg },
  sectionHead: { gap: 2 },
  grid: { gap: space.md },
  gridRow: { flexDirection: "row", gap: space.md },
  cell: { flex: 1 },
  suggestions: { gap: space.sm, marginTop: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.xs + 2 },
  chip: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: space.md, minHeight: 36, justifyContent: "center" },
  chipText: { fontFamily: fonts.bold },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: space.md, paddingBottom: 120 },
  list: { padding: space.lg, gap: space.sm },
  listHead: { gap: space.sm },
  emptyAsk: { alignSelf: "stretch", marginTop: space.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.md,
    padding: space.md,
    minHeight: 72,
  },
  flex: { flex: 1, gap: 2 },
});
