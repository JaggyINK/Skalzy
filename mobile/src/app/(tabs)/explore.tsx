import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useDeferredValue, useMemo, useState } from "react";
import { FlatList, Keyboard, Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ModuleArt } from "../../components/ModuleArt";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { type MatchField, searchModules, type SearchResult } from "../../lib/search";
import { SEARCH_INDEX } from "../../lib/searchIndex";
import { fonts, HIT, radius, space } from "../../theme/tokens";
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
        <Animated.View entering={FadeIn} style={styles.suggestions}>
          <Txt variant="label" muted>
            Idées de recherche
          </Txt>
          <View style={styles.chips}>
            {SUGGESTIONS.map((s) => (
              <Pressable
                key={s}
                onPress={() => setQuery(s)}
                accessibilityRole="button"
                style={[styles.chip, { borderColor: c.line, backgroundColor: c.bg }]}
              >
                <Txt variant="caption" style={styles.chipText}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </View>
        </Animated.View>
      ) : results.length === 0 ? (
        <Animated.View entering={FadeIn} style={styles.empty}>
          <Puffy size={150} pose="reflechit" />
          <Txt variant="heading" center>
            Hmm, rien sur « {deferred.trim()} »
          </Txt>
          <Txt variant="body" muted center>
            Essaie un autre mot : « pub », « fournisseur », « prix »… Puffy cherche encore 🤔
          </Txt>
        </Animated.View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(r) => r.module.id}
          keyboardShouldPersistTaps="handled"
          onScrollBeginDrag={Keyboard.dismiss}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            <Txt variant="caption" muted accessibilityLiveRegion="polite">
              {results.length} module{results.length > 1 ? "s" : ""}
            </Txt>
          }
          renderItem={({ item, index }) => <ResultRow result={item} index={index} />}
        />
      )}
    </View>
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
  suggestions: { padding: space.lg, gap: space.sm },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  chip: { borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: HIT, justifyContent: "center" },
  chipText: { fontFamily: fonts.bold },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", padding: space.xl, gap: space.md, paddingBottom: 120 },
  list: { padding: space.lg, gap: space.sm },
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
