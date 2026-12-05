import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { IconButton } from "../../components/IconButton";
import { AccountCard } from "../../features/account/AccountCard";
import { SaveProgressBanner } from "../../features/account/SaveProgressBanner";
import { ProgressBar } from "../../components/ProgressBar";
import { ReferralCodeInput } from "../../components/ReferralCodeInput";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { formatEnergyEnd } from "../../features/lives/format";
import { ProfileMotivationRows } from "../../features/motivation/ProfileMotivationRows";
import { FriendsProfileRow } from "../../features/social/FriendsProfileRow";
import { AppVersion, TestProBadge } from "../../features/testTools/ProfileTestTools";
import { useLives } from "../../features/lives/useLives";
import { useStats } from "../../hooks/useStats";
import { MODULES } from "../../lib/content";
import { formatDuration, MAX_HEARTS } from "../../lib/gamification";
import { streakPose } from "../../mascot/getPuffy";
import { useAccount } from "../../store/accountStore";
import { useEntitlements, useIsPro } from "../../store/entitlementsStore";
import { useProgress } from "../../store/progressStore";
import { fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { Icon, IconText, type IconName } from "../../components/Icon";
import { ModuleArt } from "../../components/ModuleArt";

export default function Profile() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { xp, level, streak, streakLost } = useStats();
  const passedQuizzes = useProgress((s) => s.passedQuizzes);
  const completedCount = useProgress((s) => Object.keys(s.completedLessons).length);
  const signedIn = useAccount((s) => s.userId !== null);
  const pseudo = useAccount((s) => s.profile?.pseudo ?? null);

  const isPro = useIsPro();
  const proPurchased = useEntitlements((s) => s.proPurchased);
  const proUntil = useEntitlements((s) => s.proUntil);
  const untilText =
    !proPurchased && proUntil ? new Date(proUntil).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }) : null;

  const lives = useLives();
  const badges = MODULES.filter((m) => m.id in passedQuizzes);

  return (
    <ScrollView
      // Éditeur de pseudo et code de parrainage : le clavier ne cache pas le champ, un seul toucher suffit.
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.md }]}
    >
      <View style={styles.topBar}>
        <IconButton symbol="gearshape.fill" size={24} color={c.ink} onPress={() => router.push("/settings")} accessibilityLabel="Réglages" />
      </View>
      <View style={styles.hero}>
        <Puffy size={140} pose={streakPose(streak, streakLost)} />
        <Txt variant="title" accessibilityRole="header" center numberOfLines={2}>
          {signedIn && pseudo ? `Salut ${pseudo} !` : "Ton profil"}
        </Txt>
      </View>

      {signedIn ? <AccountCard /> : <SaveProgressBanner />}

      <View style={styles.statsGrid}>
        <Stat icon="bolt" label="XP total" value={String(xp)} href="/sheets/xp" />
        <Stat icon="flame" label="Série" value={`${streak} j`} href="/sheets/streak" />
        <Stat icon="books" label="Leçons" value={String(completedCount)} href="/sheets/lessons" />
        <Stat icon="badge" label="Badges" value={String(badges.length)} href="/sheets/badges" />
      </View>

      <Pressable
        onPress={() => router.push("/sheets/xp")}
        accessibilityRole="button"
        accessibilityHint="Détail de tes XP et de ton niveau"
        style={({ pressed }) => [styles.box, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
      >
        <View style={styles.levelRow}>
          <Txt variant="heading">Niveau {level.level}</Txt>
          <Txt variant="caption" muted>
            {level.current} / {level.needed} XP
          </Txt>
        </View>
        <ProgressBar value={level.current / level.needed} accessibilityLabel={`Niveau ${level.level}`} />
      </Pressable>

      <ProfileMotivationRows />

      {lives.mode !== "pro" && (
        <Pressable
          onPress={() => lives.blocked && router.push("/out-of-hearts")}
          disabled={!lives.blocked}
          accessibilityRole={lives.blocked ? "button" : "summary"}
          style={[
            styles.row,
            lives.mode === "energy" ? { borderColor: c.xp, backgroundColor: c.surface } : { borderColor: c.line },
          ]}
        >
          <Icon name={lives.mode === "energy" ? "hourglass" : "heart"} size={32} />
          <View style={styles.flex}>
            <Txt variant="bodyBold">
              {lives.mode === "energy" && lives.energyUntil !== null
                ? `Vies illimitées jusqu'à ${formatEnergyEnd(lives.energyUntil)}`
                : `${lives.count} vie${lives.count > 1 ? "s" : ""}`}
            </Txt>
            <Txt variant="caption" muted>
              {lives.mode === "energy"
                ? `Vies illimitées · encore ${formatDuration(lives.energyMsLeft ?? 0)}`
                : lives.nextHeartMs !== null
                  ? `+1 vie dans ${formatDuration(lives.nextHeartMs)} (1 toutes les 4 h, jusqu'à ${MAX_HEARTS})`
                  : lives.count > MAX_HEARTS
                    ? `Recharge en pause au-dessus de ${MAX_HEARTS}`
                    : "Tes vies sont au max"}
            </Txt>
          </View>
          {lives.blocked && (
            <Txt variant="bodyBold" muted>
              ›
            </Txt>
          )}
        </Pressable>
      )}

      <Pressable
        onPress={() => router.push("/paywall")}
        accessibilityRole="button"
        style={[styles.proCard, { backgroundColor: isPro ? c.tint : c.inverseBg }]}
      >
        <Icon name={isPro ? "star" : "rocket"} size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold" color={isPro ? c.ink : c.inverseInk}>
            {isPro ? (untilText ? `Pro jusqu'au ${untilText}` : "Skalzy Pro actif") : "Passer à Skalzy Pro"}
          </Txt>
          <Txt variant="caption" color={isPro ? c.muted : c.inverseMuted}>
            {isPro ? "Tous les modules, vies illimitées" : "Tous les modules, mini-jeux et vies illimitées"}
          </Txt>
          <TestProBadge />
        </View>
        {!isPro && (
          <Txt variant="label" color={c.inverseAccent}>
            Voir ›
          </Txt>
        )}
      </Pressable>

      <FriendsProfileRow />

      <Pressable
        onPress={() => router.push("/referral")}
        accessibilityRole="button"
        style={[styles.row, { borderColor: c.line }]}
      >
        <Icon name="gift" size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Parrainer mes amis</Txt>
          <Txt variant="caption" muted>
            1 ami inscrit = 1 jour de Pro offert
          </Txt>
        </View>
        <Txt variant="bodyBold" muted>
          ›
        </Txt>
      </Pressable>
      <ReferralCodeInput collapsible />

      <Txt variant="heading" accessibilityRole="header">
        Badges
      </Txt>
      {badges.length === 0 ? (
        <View style={[styles.box, { borderColor: c.line, backgroundColor: c.surface }]}>
          <Txt variant="caption" muted center>
            Réussis le quiz final d’un module pour gagner ton premier badge.
          </Txt>
        </View>
      ) : (
        <View style={styles.badges}>
          {badges.map((m) => (
            <View
              key={m.id}
              style={[styles.badge, { backgroundColor: c.tint, borderColor: c.line }]}
              accessible
              accessibilityLabel={`Badge ${m.badge.name}, module ${m.title}`}
            >
              <ModuleArt module={m} size={44} />
              <Txt variant="caption" center numberOfLines={2} style={styles.badgeName}>
                {m.badge.name}
              </Txt>
            </View>
          ))}
        </View>
      )}

      <Pressable
        onPress={() => router.push("/settings")}
        accessibilityRole="button"
        style={({ pressed }) => [styles.row, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
      >
        <Icon name="gear" size={32} />
        <View style={styles.flex}>
          <Txt variant="bodyBold">Réglages</Txt>
          <Txt variant="caption" muted>
            {signedIn ? "Compte, abonnement, apparence, notifications, aide" : "Abonnement, apparence, notifications, aide, compte"}
          </Txt>
        </View>
        <Txt variant="bodyBold" muted>
          ›
        </Txt>
      </Pressable>

      <AppVersion />
      <View style={{ height: insets.bottom + space.xl }} />
    </ScrollView>
  );
}

type StatHref = "/sheets/xp" | "/sheets/streak" | "/sheets/lessons" | "/sheets/badges";

/** Case de statistique : ouvre sa feuille de détail. */
function Stat({ icon, label, value, href }: { icon: IconName; label: string; value: string; href: StatHref }) {
  const c = useColors();
  return (
    <View style={styles.statCell}>
      <Pressable
        onPress={() => router.push(href)}
        accessibilityRole="button"
        accessibilityLabel={`${label} : ${value}`}
        accessibilityHint="Affiche le détail"
        style={({ pressed }) => [styles.stat, { borderColor: c.line }, pressed && { backgroundColor: c.surface }]}
      >
        <View style={styles.statTop}>
          <IconText icon={icon} iconSize={26} style={styles.statValue}>
            {value}
          </IconText>
          <Txt variant="bodyBold" muted>
            ›
          </Txt>
        </View>
        <Txt variant="caption" muted>
          {label}
        </Txt>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: space.lg, gap: space.lg },
  hero: { alignItems: "center", gap: space.xs },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  statCell: { width: "50%", padding: 6 },
  stat: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 2 },
  statValue: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  statTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.xs },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  levelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  badge: { width: "31%", borderWidth: 2, borderRadius: radius.md, padding: space.sm, alignItems: "center", gap: 4 },
  badgeName: { fontFamily: fonts.bold },
  topBar: { flexDirection: "row", justifyContent: "flex-end", marginBottom: -space.xl, marginRight: -space.sm, zIndex: 1 },
  proCard: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.lg, padding: space.lg },
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg, minHeight: 64 },
});
