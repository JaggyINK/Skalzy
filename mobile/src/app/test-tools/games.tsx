import { Redirect, router } from "expo-router";
import { memo, useCallback } from "react";
import { Pressable, SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Txt } from "../../components/Txt";
import { GAME_META, gamesOf } from "../../features/games/engine";
import { ScreenNav } from "../../features/motivation/ScreenNav";
import { MODULES } from "../../lib/content";
import { TEST_TOOLS_ENABLED } from "../../lib/testTools";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import type { Game } from "../../types/content";

interface GameItem {
  moduleId: string;
  game: Game;
}

/** Tous les mini-jeux, groupés par module (calculé une fois : le contenu est figé dans le bundle). */
const SECTIONS = MODULES.map((m) => ({
  key: m.id,
  title: `${m.emoji} ${m.title}`,
  data: gamesOf(m).map((game): GameItem => ({ moduleId: m.id, game })),
})).filter((s) => s.data.length > 0);

const TOTAL = SECTIONS.reduce((n, s) => n + s.data.length, 0);

/** Outils de test : ouvrir n'importe quel mini-jeu directement (sans limite gratuite ni ordre du parcours). */
export default function TestToolsGamesScreen() {
  if (!TEST_TOOLS_ENABLED) return <Redirect href="/" />;
  return <GamesList />;
}

function GamesList() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const open = useCallback(
    (item: GameItem) => router.push({ pathname: "/game/[moduleId]/[gameId]", params: { moduleId: item.moduleId, gameId: item.game.id } }),
    [],
  );

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav title={`Mini-jeux (${TOTAL})`} />
      <SectionList
        sections={SECTIONS}
        keyExtractor={(item) => `${item.moduleId}/${item.game.id}`}
        renderSectionHeader={({ section }) => (
          <View style={[styles.header, { backgroundColor: c.bg }]}>
            <Txt variant="label" muted accessibilityRole="header" numberOfLines={2}>
              {section.title}
            </Txt>
          </View>
        )}
        renderItem={({ item }) => <GameRow item={item} onOpen={open} />}
        stickySectionHeadersEnabled
        initialNumToRender={20}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + space.xl }]}
      />
    </View>
  );
}

const GameRow = memo(function GameRow({ item, onOpen }: { item: GameItem; onOpen: (item: GameItem) => void }) {
  const c = useColors();
  const meta = GAME_META[item.game.type];
  return (
    <Pressable
      onPress={() => onOpen(item)}
      accessibilityRole="button"
      accessibilityLabel={`${meta.label} : ${item.game.title}`}
      style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
    >
      <Txt style={styles.emoji}>{meta.emoji}</Txt>
      <View style={styles.flex}>
        <Txt variant="bodyBold" numberOfLines={2}>
          {item.game.title}
        </Txt>
        <Txt variant="caption" muted>
          {meta.label} · après la leçon {item.game.afterLesson}
        </Txt>
      </View>
      <Txt variant="bodyBold" muted>
        ›
      </Txt>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: space.lg, gap: space.sm },
  header: { paddingTop: space.lg, paddingBottom: space.xs },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.md, padding: space.md, minHeight: 56 },
  emoji: { fontSize: 24, lineHeight: 30 },
  flex: { flex: 1 },
});
