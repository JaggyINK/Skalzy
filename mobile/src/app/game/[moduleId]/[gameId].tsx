import * as Haptics from "expo-haptics";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../../components/Button";
import { Celebration } from "../../../components/Celebration";
import { IconButton } from "../../../components/IconButton";
import { Markdown } from "../../../components/Markdown";
import { Puffy } from "../../../components/Puffy";
import { Txt } from "../../../components/Txt";
import { BuilderGameView } from "../../../features/games/components/BuilderGameView";
import { SimulatorGameView } from "../../../features/games/components/SimulatorGameView";
import { SpeedRoundGameView } from "../../../features/games/components/SpeedRoundGameView";
import { SpotErrorGameView } from "../../../features/games/components/SpotErrorGameView";
import { SwipeGameView } from "../../../features/games/components/SwipeGameView";
import type { GameOutcome } from "../../../features/games/components/types";
import { DEMO_GAMES } from "../../../features/games/demoGames";
import { GAME_META, gamesOf } from "../../../features/games/engine";
import { QuestRewards } from "../../../features/motivation/QuestRewards";
import { gameGems } from "../../../lib/motivation/gems";
import type { RewardSummary } from "../../../store/progressStore";
import { getModule } from "../../../lib/content";
import { useProgress } from "../../../store/progressStore";
import { space } from "../../../theme/tokens";
import { useColors } from "../../../theme/useTheme";
import type { Game } from "../../../types/content";
import { playSound } from "../../../services/sounds";
import { usePlayGuard } from "../../../hooks/usePlayGuard";
import { IconText } from "../../../components/Icon";
import { goBack } from "../../../features/navigation/goBack";

const DEMO_MODULE = "demo";

function resolveGame(moduleId?: string, gameId?: string): Game | undefined {
  if (__DEV__ && moduleId === DEMO_MODULE) return DEMO_GAMES.find((g) => g.id === gameId || g.type === gameId);
  const module = getModule(moduleId);
  return module ? gamesOf(module).find((g) => g.id === gameId) : undefined;
}

type Phase = { kind: "intro" } | { kind: "playing" } | { kind: "done"; outcome: GameOutcome; rewards: RewardSummary };

export default function GameScreen() {
  const { moduleId, gameId, play } = useLocalSearchParams<{ moduleId: string; gameId: string; play?: string }>();
  const game = useMemo(() => resolveGame(moduleId, gameId), [moduleId, gameId]);
  const insets = useSafeAreaInsets();
  const demo = moduleId === DEMO_MODULE;
  const guard = usePlayGuard(moduleId, game && !demo ? { kind: "game", game } : null);
  if (!game) {
    return (
      <View style={[styles.root, { paddingTop: insets.top }]}>
        <IconButton symbol="xmark" onPress={() => goBack()} accessibilityLabel="Fermer" />
        <Txt center>Mini-jeu introuvable.</Txt>
      </View>
    );
  }
  return guard ?? <GamePlayer game={game} demo={demo} skipIntro={play === "1"} />;
}

function GamePlayer({ game, demo, skipIntro }: { game: Game; demo: boolean; skipIntro: boolean }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const completeGame = useProgress((s) => s.completeGame);
  const [phase, setPhase] = useState<Phase>(skipIntro ? { kind: "playing" } : { kind: "intro" });
  const [round, setRound] = useState(0);
  const meta = GAME_META[game.type];

  const finish = useCallback(
    (outcome: GameOutcome) => {
      const rewards = demo ? { gems: gameGems(), quests: [] } : completeGame({ gameId: game.id, xp: game.xp, score: outcome.score });
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      playSound("lessonComplete");
      setPhase({ kind: "done", outcome, rewards });
    },
    [completeGame, demo, game],
  );

  const quit = () => {
    if (phase.kind !== "playing") return goBack();
    Alert.alert("Quitter le jeu ?", "Ta partie en cours sera perdue.", [
      { text: "Rester", style: "cancel" },
      { text: "Quitter", style: "destructive", onPress: () => goBack() },
    ]);
  };

  if (phase.kind === "done") {
    const pct = Math.round(phase.outcome.score * 100);
    return (
      <Celebration
        title={pct >= 80 ? "Bravo !" : pct >= 50 ? "Pas mal !" : "Bien essayé !"}
        subtitle={phase.outcome.summary}
        pose={pct >= 50 ? "fete" : "bravo"}
        confetti={pct >= 50}
        stats={[
          { label: "XP gagnés", value: Math.round(game.xp * Math.min(1, Math.max(0, phase.outcome.score))), prefix: "+", icon: "bolt", color: c.xp },
          { label: "Gemmes", value: phase.rewards.gems, prefix: "+", icon: "gem", color: c.gem },
          { label: "Score", value: pct, suffix: " %", icon: "target", color: c.accent },
        ]}
        actions={
          <>
            <Button label="Continuer" onPress={() => goBack()} />
            <Button
              label="Rejouer"
              variant="secondary"
              onPress={() => {
                setRound((r) => r + 1);
                setPhase({ kind: "playing" });
              }}
            />
          </>
        }
      >
        <QuestRewards quests={phase.rewards.quests} />
      </Celebration>
    );
  }

  const fillScreen = game.type === "swipe" || game.type === "speed_round";

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <View style={styles.header}>
        <IconButton symbol="xmark" onPress={quit} accessibilityLabel="Quitter le mini-jeu" />
        <IconText icon={meta.icon} iconSize={22} variant="label" color={c.accent} numberOfLines={1} center containerStyle={styles.headerTitle}>
          {meta.label}
        </IconText>
        <View style={styles.headerSpacer} />
      </View>

      {phase.kind === "intro" ? (
        <View style={[styles.intro, { paddingBottom: insets.bottom + space.md }]}>
          <View style={styles.introBody}>
            <Puffy size={150} pose="reflechit" />
            <Animated.View entering={FadeInDown.delay(80)} style={styles.introText}>
              <Txt variant="display" center accessibilityRole="header">
                {game.title}
              </Txt>
              <Markdown variant="body" center>
                {game.intro}
              </Markdown>
              <IconText icon="bolt" iconSize={20} gap={4} variant="label" color={c.xp}>
                {`Jusqu'à +${game.xp} XP`}
              </IconText>
            </Animated.View>
          </View>
          <Button label={game.type === "speed_round" ? "Lancer le chrono" : "Jouer"} onPress={() => setPhase({ kind: "playing" })} />
        </View>
      ) : fillScreen ? (
        <View style={[styles.fill, { paddingBottom: insets.bottom + space.md }]}>
          <GameBody key={round} game={game} onFinish={finish} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]} keyboardShouldPersistTaps="handled">
          <GameBody key={round} game={game} onFinish={finish} />
        </ScrollView>
      )}
    </View>
  );
}

function GameBody({ game, onFinish }: { game: Game; onFinish: (o: GameOutcome) => void }) {
  switch (game.type) {
    case "swipe":
      return <SwipeGameView game={game} onFinish={onFinish} />;
    case "simulator":
      return <SimulatorGameView game={game} onFinish={onFinish} />;
    case "spot_error":
      return <SpotErrorGameView game={game} onFinish={onFinish} />;
    case "speed_round":
      return <SpeedRoundGameView game={game} onFinish={onFinish} />;
    case "builder":
      return <BuilderGameView game={game} onFinish={onFinish} />;
  }
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: space.sm },
  headerTitle: { flex: 1 },
  headerSpacer: { width: 44 },
  intro: { flex: 1, paddingHorizontal: space.xl, justifyContent: "space-between" },
  introBody: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.lg },
  introText: { alignItems: "center", gap: space.md },
  fill: { flex: 1, paddingHorizontal: space.xl, paddingTop: space.md },
  scroll: { padding: space.xl, paddingTop: space.md },
});
