import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Icon, IconText, type IconName } from "../../components/Icon";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { ScreenNav } from "../../features/motivation/ScreenNav";
import { AquariumScene } from "../../features/puffy/AquariumScene";
import { getTrophy, TIER_COLORS, TIER_NAMES, TROPHIES } from "../../lib/motivation/trophies";
import { AQUARIUM_ITEMS } from "../../lib/puffy/aquarium";
import { EVOLUTIONS } from "../../lib/puffy/evolution";
import type { PlayerCard } from "../../lib/social/playerCard";
import { SOCIAL_ERROR_TEXT, socialApi } from "../../services/social";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

const TOTAL_TIERS = TROPHIES.reduce((n, t) => n + t.tiers.length, 0);

/** Profil public d'un joueur (classement, amis) : son Puffy dans son aquarium, ses stats et sa vitrine. */
export default function PlayerProfile() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [card, setCard] = useState<PlayerCard | "missing" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [attempt, setAttempt] = useState(0);
  const load = useCallback(() => {
    setError(null);
    setCard(null);
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    let alive = true;
    void socialApi.getPlayerCard(id ?? "").then((result) => {
      if (!alive) return;
      if (result.ok) setCard(result.data);
      else setError(SOCIAL_ERROR_TEXT[result.error]);
    });
    return () => {
      alive = false;
    };
  }, [id, attempt]);

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <ScreenNav title={card && card !== "missing" ? card.pseudo : "Profil"} />
      {error ? (
        <View style={styles.center}>
          <Txt center muted>
            {error}
          </Txt>
          <Button label="Réessayer" variant="secondary" onPress={load} />
        </View>
      ) : card === null ? (
        <View style={styles.center}>
          <ActivityIndicator accessibilityLabel="Chargement du profil" />
        </View>
      ) : card === "missing" ? (
        <View style={styles.center}>
          <Txt center muted>
            Ce profil n&apos;est pas disponible.
          </Txt>
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
          <View style={[styles.tank, { borderColor: c.line }]}>
            <AquariumScene items={card.aquarium} themeId={card.theme}>
              <View style={styles.puffy} pointerEvents="none">
                <Puffy size={130} theme={card.theme} outfit={card.outfit} stage={card.stage} accessibilityLabel={`Puffy de ${card.pseudo}, forme ${EVOLUTIONS[card.stage].name}`} />
              </View>
            </AquariumScene>
          </View>
          <View style={styles.head}>
            <Txt variant="title" center accessibilityRole="header">
              {card.pseudo}
            </Txt>
            <Txt variant="label" color={c.accent} center>
              {EVOLUTIONS[card.stage].name}
            </Txt>
          </View>

          <View style={styles.grid}>
            <Stat icon="bolt" label="XP total" value={card.xp.toLocaleString("fr-FR")} />
            <Stat icon="flame" label="Série" value={`${card.streak} j`} />
            <Stat icon="books" label="Leçons" value={String(card.lessons)} />
            <Stat icon="badge" label="Badges" value={String(card.badges)} />
          </View>

          <View style={[styles.box, { borderColor: c.line }]}>
            <IconText icon="trophy" iconSize={22} variant="bodyBold">
              {`Trophées · ${card.trophyTiers} / ${TOTAL_TIERS} paliers`}
            </IconText>
            {card.showcase.length === 0 ? (
              <Txt variant="caption" muted>
                Pas encore de trophée en vitrine.
              </Txt>
            ) : (
              card.showcase.map((t) => {
                const def = getTrophy(t.id);
                if (!def) return null;
                return (
                  <View key={t.id} style={styles.trophy} accessible accessibilityLabel={`${def.title}, palier ${TIER_NAMES[t.tier - 1]}`}>
                    <View style={[styles.medal, { backgroundColor: TIER_COLORS[t.tier - 1] }]}>
                      <Icon name={def.icon} size={22} />
                    </View>
                    <View style={styles.flex}>
                      <Txt variant="bodyBold">{def.title}</Txt>
                      <Txt variant="caption" muted>
                        {`${TIER_NAMES[t.tier - 1]} · ${def.describe(def.tiers[t.tier - 1])}`}
                      </Txt>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          <Txt variant="caption" muted center>
            {`Aquarium : ${card.aquarium.length} / ${AQUARIUM_ITEMS.length} objets`}
            {card.joined ? ` · Inscrit le ${new Date(card.joined).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}` : ""}
          </Txt>
        </ScrollView>
      )}
    </View>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const c = useColors();
  return (
    <View style={styles.cell}>
      <View style={[styles.stat, { borderColor: c.line }]} accessible accessibilityLabel={`${label} : ${value}`}>
        <IconText icon={icon} iconSize={22} variant="heading">
          {value}
        </IconText>
        <Txt variant="caption" muted>
          {label}
        </Txt>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, padding: space.xl },
  scroll: { paddingHorizontal: space.lg, gap: space.md, paddingTop: space.sm },
  tank: { height: 240, borderRadius: radius.lg, borderWidth: 2, overflow: "hidden" },
  puffy: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center" },
  head: { gap: 2 },
  grid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  cell: { width: "50%", padding: 6 },
  stat: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 2 },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  trophy: { flexDirection: "row", alignItems: "center", gap: space.md },
  medal: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  flex: { flex: 1 },
});
