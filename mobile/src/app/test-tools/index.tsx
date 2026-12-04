import { Redirect, router } from "expo-router";
import { type ReactNode, useMemo } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { ScreenNav } from "../../features/motivation/ScreenNav";
import {
  activateEnergy24h,
  addGems,
  emptyLives,
  freshStart,
  refillLives,
  restoreModuleLimit,
  sendTestNotifications,
  setStreak,
  setTestPro,
  simulateMissedDay,
  techInfo,
  unlockAllModules,
} from "../../features/testTools/actions";
import { confirmAndRun, restartAtWelcome } from "../../features/testTools/confirm";
import { useLives } from "../../features/lives/useLives";
import { MODULES } from "../../lib/content";
import { FREE_MODULE_LIMIT } from "../../lib/freemium";
import { NOTIFICATION_KINDS } from "../../lib/notifications/types";
import { TEST_TOOLS_ENABLED } from "../../lib/testTools";
import { gamesOf } from "../../features/games/engine";
import { useAccount } from "../../store/accountStore";
import { useIsTestPro, useTestModulesUnlocked } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { IconText } from "../../components/Icon";

const GAME_COUNT = MODULES.reduce((n, m) => n + gamesOf(m).length, 0);

/** Outils de test : jamais disponibles dans un build de production sans EXPO_PUBLIC_TEST_TOOLS=1. */
export default function TestToolsScreen() {
  if (!TEST_TOOLS_ENABLED) return <Redirect href="/" />;
  return <TestTools />;
}

function TestTools() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const testPro = useIsTestPro();
  const modulesUnlocked = useTestModulesUnlocked();
  const lives = useLives(5_000);
  const gems = useProgress((s) => s.gems);
  const streak = useProgress((s) => s.streak.count);
  const freezes = useProgress((s) => s.streakFreezes);
  const userId = useAccount((s) => s.userId);
  const gemsMode = useProgress((s) => s.gemsMode);
  const signedIn = userId !== null;
  const serverGems = signedIn && gemsMode === "server";
  const info = useMemo(() => techInfo({ userId, serverGems }), [userId, serverGems]);

  const livesText =
    lives.mode === "pro"
      ? "Pro : vies illimitées"
      : lives.mode === "energy"
        ? "Vies illimitées (pack 24 h / 7 jours)"
        : `${lives.count} vie${lives.count > 1 ? "s" : ""}`;

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav title="Outils de test" />
      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}>
        <View style={[styles.banner, { backgroundColor: c.surface, borderColor: c.line }]}>
          <IconText icon="tools" iconSize={22} variant="caption" muted>
            Réservé aux tests : visible en développement ou avec EXPO_PUBLIC_TEST_TOOLS=1 (TestFlight interne), jamais en
            production. Les achats et les changements ici sont simulés, sur cet appareil.
          </IconText>
        </View>

        <Section title="Skalzy Pro" status={testPro ? "Pro (test) actif" : "Pro (test) inactif"}>
          <Button
            label={testPro ? "Désactiver Skalzy Pro" : "Activer Skalzy Pro"}
            variant={testPro ? "secondary" : "primary"}
            onPress={() =>
              confirmAndRun({
                title: testPro ? "Désactiver Pro (test) ?" : "Activer Pro (test) ?",
                message: testPro
                  ? "Tu repasses en version gratuite (sauf abonnement ou jours Pro réels)."
                  : "Pro simulé sur cet appareil : tous les modules, mini-jeux et vies illimitées. Aucun achat n'est fait.",
                run: () => setTestPro(!testPro),
              })
            }
          />
        </Section>

        <Section title="Vies" status={livesText}>
          <Button
            label="Mettre à 0 vie"
            variant="secondary"
            onPress={() =>
              confirmAndRun({
                title: "Mettre à 0 vie ?",
                message: "Les vies tombent à 0 et les vies illimitées achetées sont coupées (avec Pro, elles restent illimitées).",
                run: emptyLives,
              })
            }
          />
          <Button
            label="5 vies, recharge terminée"
            variant="secondary"
            onPress={() => confirmAndRun({ title: "Remettre 5 vies ?", message: "La recharge en cours est terminée.", run: refillLives })}
          />
          <Button
            label="Activer les vies illimitées 24 h"
            variant="secondary"
            onPress={() =>
              confirmAndRun({ title: "Activer les vies illimitées 24 h ?", message: "Vies illimitées pendant 24 h, sans achat.", run: activateEnergy24h })
            }
          />
        </Section>

        <Section
          title="Gemmes"
          status={`${gems} gemmes · ${serverGems ? "gérées par le serveur" : "locales"}`}
          caption={serverGems ? "Compte connecté en mode serveur : impossible d'ajouter des gemmes depuis l'app." : undefined}
        >
          <Button
            label="+500 gemmes"
            variant="secondary"
            onPress={() =>
              confirmAndRun({ title: "Ajouter 500 gemmes ?", message: "Ajout local, sur cet appareil seulement.", run: () => addGems(500) })
            }
          />
        </Section>

        <Section
          title="Modules"
          status={modulesUnlocked ? "Tous ouverts (test)" : `Limite gratuite : ${FREE_MODULE_LIMIT} modules`}
        >
          <Button
            label={modulesUnlocked ? `Remettre la limite à ${FREE_MODULE_LIMIT}` : "Débloquer tous les modules"}
            variant="secondary"
            onPress={() =>
              confirmAndRun(
                modulesUnlocked
                  ? {
                      title: `Remettre la limite à ${FREE_MODULE_LIMIT} ?`,
                      message: `Seuls tes ${FREE_MODULE_LIMIT} premiers modules démarrés restent ouverts.`,
                      run: restoreModuleLimit,
                    }
                  : { title: "Débloquer tous les modules ?", message: "Gratuitement, sans passer Pro.", run: unlockAllModules },
              )
            }
          />
        </Section>

        <Section title="Série" status={`${streak} jour${streak > 1 ? "s" : ""} · ${freezes} gel${freezes > 1 ? "s" : ""}`}>
          <View style={styles.row}>
            {[7, 30].map((days) => (
              <Button
                key={days}
                label={`${days} jours`}
                variant="secondary"
                style={styles.flex}
                onPress={() =>
                  confirmAndRun({
                    title: `Série de ${days} jours ?`,
                    message: "La série est prolongée aujourd'hui (Puffy gonflé dès 7 jours).",
                    run: () => setStreak(days),
                  })
                }
              />
            ))}
          </View>
          <Button
            label="Simuler une journée manquée"
            variant="secondary"
            onPress={() =>
              confirmAndRun({
                title: "Simuler une journée manquée ?",
                message: "Hier compte comme manqué : un gel est utilisé s'il en reste, sinon la série est perdue (réparable 48 h).",
                run: simulateMissedDay,
              })
            }
          />
        </Section>

        <Section title="Aller directement">
          <Button label={`Mini-jeux (${GAME_COUNT})`} variant="secondary" onPress={() => router.push("/test-tools/games")} />
          <Button
            label="Écran de fin de leçon"
            variant="secondary"
            onPress={() =>
              router.push({
                pathname: "/lesson-complete",
                params: { moduleId: MODULES[0]?.id ?? "", kind: "lesson", xp: "20", mistakes: "0", score: "100", passed: "1", gems: "10" },
              })
            }
          />
        </Section>

        <Section title="Notifications" caption={`Une de chaque type (${NOTIFICATION_KINDS.length}), tout de suite.`}>
          <Button
            label="Envoyer les notifications de test"
            variant="secondary"
            onPress={() =>
              confirmAndRun({
                title: "Envoyer les notifications ?",
                message: "Une notification de chaque type arrive tout de suite (iOS peut demander l'autorisation).",
                run: sendTestNotifications,
              })
            }
          />
        </Section>

        <Section title="État technique">
          <View style={[styles.table, { borderColor: c.line }]}>
            {info.map((row, i) => (
              <View
                key={row.label}
                style={[styles.tableRow, i > 0 && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }]}
                accessible
                accessibilityLabel={`${row.label} : ${row.value}`}
              >
                <Txt variant="caption" muted>
                  {row.label}
                </Txt>
                <Txt variant="caption" selectable style={styles.value}>
                  {row.value}
                </Txt>
              </View>
            ))}
          </View>
        </Section>

        <Section
          title="Nouveau départ"
          caption="Efface TOUT (progression, réglages, thème, gemmes, quêtes, trophées, alertes, consentements, notifications, synchro, session) et revient à l'écran de bienvenue, comme une première installation."
        >
          <Button
            label="Nouveau départ"
            variant="danger"
            onPress={() =>
              confirmAndRun({
                title: "Nouveau départ ?",
                message: signedIn
                  ? "Tout ce qui est sur cet iPhone est effacé et tu es déconnectée. Ton compte reste intact sur le serveur."
                  : "Tout ce qui est sur cet iPhone est effacé, comme une première installation.",
                confirmLabel: "Tout effacer",
                destructive: true,
                run: () => freshStart({ resetRemote: false }),
                onSuccess: restartAtWelcome,
              })
            }
          />
        </Section>
      </ScrollView>
    </View>
  );
}

function Section({ title, status, caption, children }: { title: string; status?: string; caption?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[styles.section, { borderColor: c.line }]}>
      <View style={styles.sectionHead}>
        <Txt variant="heading" accessibilityRole="header" style={styles.flex}>
          {title}
        </Txt>
        {status ? (
          <Txt variant="caption" color={c.accent} style={styles.status}>
            {status}
          </Txt>
        ) : null}
      </View>
      {caption ? (
        <Txt variant="caption" muted>
          {caption}
        </Txt>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { paddingHorizontal: space.lg, paddingTop: space.md, gap: space.lg },
  banner: { borderWidth: 2, borderRadius: radius.md, padding: space.md },
  section: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  sectionHead: { flexDirection: "row", alignItems: "center", gap: space.sm, flexWrap: "wrap" },
  status: { textAlign: "right", flexShrink: 1 },
  row: { flexDirection: "row", gap: space.md },
  flex: { flex: 1 },
  table: { borderWidth: 2, borderRadius: radius.md, overflow: "hidden" },
  tableRow: { flexDirection: "row", justifyContent: "space-between", gap: space.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  value: { flexShrink: 1, textAlign: "right" },
});
