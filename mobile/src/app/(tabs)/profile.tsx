import { router } from "expo-router";
import { Linking, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { AccountActions } from "../../features/account/AccountActions";
import { AccountCard } from "../../features/account/AccountCard";
import { SaveProgressBanner } from "../../features/account/SaveProgressBanner";
import { ProgressBar } from "../../components/ProgressBar";
import { ReferralCodeInput } from "../../components/ReferralCodeInput";
import { Puffy } from "../../components/Puffy";
import { ThemePicker } from "../../components/ThemePicker";
import { Txt } from "../../components/Txt";
import { openLegalPage } from "../../features/legal/LegalLinks";
import { PreferencesRows } from "../../features/settings/PreferencesRows";
import { NotificationsProfileRows } from "../../features/notifications/NotificationsProfileRows";
import { formatEnergyEnd } from "../../features/lives/format";
import { ProfileMotivationRows } from "../../features/motivation/ProfileMotivationRows";
import { FriendsProfileRow } from "../../features/social/FriendsProfileRow";
import { freshStart } from "../../features/testTools/actions";
import { confirmAndRun, restartAtWelcome } from "../../features/testTools/confirm";
import { AppVersion, TestProBadge, TestToolsProfileSection } from "../../features/testTools/ProfileTestTools";
import { useLives } from "../../features/lives/useLives";
import { useStats } from "../../hooks/useStats";
import { MODULES } from "../../lib/content";
import { formatDuration, MAX_HEARTS } from "../../lib/gamification";
import { type LegalPage, MANAGE_SUBSCRIPTIONS_URL } from "../../lib/legal";
import { streakPose } from "../../mascot/getPuffy";
import { isSupabaseConfigured } from "../../services/supabase/config";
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

  // Même code que « Nouveau départ » (Outils de test) : tout est effacé, retour à l'écran de bienvenue.
  // Sur un compte, la progression serveur est effacée d'abord (sinon une reconnexion la ramènerait).
  const confirmReset = () =>
    confirmAndRun({
      title: "Réinitialiser la progression ?",
      message: signedIn
        ? "Tout sera effacé : progression, réglages, thème, gemmes, quêtes, trophées, alertes et notifications, ici et sur ton compte. Tu seras déconnectée et tu repartiras de l'écran de bienvenue."
        : "Tout sera effacé : progression, réglages, thème, gemmes, quêtes, trophées, alertes et notifications. Tu repartiras de l'écran de bienvenue.",
      confirmLabel: "Réinitialiser",
      destructive: true,
      run: () => freshStart({ resetRemote: signedIn }),
      onSuccess: restartAtWelcome,
    });

  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + space.md }]}
    >
      <View style={styles.hero}>
        <Puffy size={140} pose={streakPose(streak, streakLost)} />
        <Txt variant="title" accessibilityRole="header" center numberOfLines={2}>
          {signedIn && pseudo ? `Salut ${pseudo} !` : "Ton profil"}
        </Txt>
      </View>

      {signedIn ? <AccountCard /> : <SaveProgressBanner />}

      <View style={styles.statsGrid}>
        <Stat icon="bolt" label="XP total" value={String(xp)} />
        <Stat icon="flame" label="Série" value={`${streak} j`} />
        <Stat icon="books" label="Leçons" value={String(completedCount)} />
        <Stat icon="badge" label="Badges" value={String(badges.length)} />
      </View>

      <View style={[styles.box, { borderColor: c.line }]}>
        <View style={styles.levelRow}>
          <Txt variant="heading">Niveau {level.level}</Txt>
          <Txt variant="caption" muted>
            {level.current} / {level.needed} XP
          </Txt>
        </View>
        <ProgressBar value={level.current / level.needed} accessibilityLabel={`Niveau ${level.level}`} />
      </View>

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

      <Txt variant="heading" accessibilityRole="header">
        Notifications
      </Txt>
      <NotificationsProfileRows />

      <Txt variant="heading" accessibilityRole="header">
        Thème
      </Txt>
      <ThemePicker puffySize={72} />

      <Txt variant="heading" accessibilityRole="header">
        Préférences
      </Txt>
      <PreferencesRows />

      {signedIn && (
        <>
          <Txt variant="heading" accessibilityRole="header">
            Compte
          </Txt>
          <AccountActions />
        </>
      )}
      {!signedIn && isSupabaseConfigured && (
        <Button label="J'ai déjà un compte" variant="secondary" onPress={() => router.push({ pathname: "/account/email", params: { mode: "signin" } })} />
      )}

      <Txt variant="heading" accessibilityRole="header">
        Légal
      </Txt>
      <View style={[styles.legalList, { borderColor: c.line }]}>
        {proPurchased && (
          <LegalRow label="Gérer mon abonnement" onPress={() => void Linking.openURL(MANAGE_SUBSCRIPTIONS_URL).catch(() => undefined)} />
        )}
        {LEGAL_ROWS.map((row, i) => (
          <LegalRow key={row.page} label={row.label} onPress={() => openLegalPage(row.page)} divider={i > 0 || proPurchased} />
        ))}
      </View>

      <TestToolsProfileSection />

      <Button label="Réinitialiser la progression" variant="ghost" onPress={confirmReset} style={styles.reset} />
      <AppVersion />
      <View style={{ height: insets.bottom + space.xl }} />
    </ScrollView>
  );
}

const LEGAL_ROWS: { page: LegalPage; label: string }[] = [
  { page: "terms", label: "Conditions générales (CGU / CGV)" },
  { page: "privacy", label: "Politique de confidentialité" },
  { page: "legalNotice", label: "Mentions légales" },
];

function LegalRow({ label, onPress, divider = false }: { label: string; onPress: () => void; divider?: boolean }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="link"
      style={({ pressed }) => [styles.legalRow, divider && { borderTopColor: c.line, borderTopWidth: StyleSheet.hairlineWidth }, pressed && { backgroundColor: c.surface }]}
    >
      <Txt variant="body" style={styles.flex}>
        {label}
      </Txt>
      <Txt variant="bodyBold" muted>
        ›
      </Txt>
    </Pressable>
  );
}

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const c = useColors();
  return (
    <View style={styles.statCell}>
      <View style={[styles.stat, { borderColor: c.line }]} accessible accessibilityLabel={`${label} : ${value}`}>
        <IconText icon={icon} iconSize={26} style={styles.statValue}>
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
  scroll: { paddingHorizontal: space.lg, gap: space.lg },
  hero: { alignItems: "center", gap: space.xs },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", marginHorizontal: -6 },
  statCell: { width: "50%", padding: 6 },
  stat: { borderWidth: 2, borderRadius: radius.md, padding: space.md, gap: 2 },
  statValue: { fontFamily: fonts.black, fontSize: 22, lineHeight: 28 },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.sm },
  levelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  badges: { flexDirection: "row", flexWrap: "wrap", gap: space.sm },
  badge: { width: "31%", borderWidth: 2, borderRadius: radius.md, padding: space.sm, alignItems: "center", gap: 4 },
  badgeName: { fontFamily: fonts.bold },
  reset: { marginTop: space.md },
  proCard: { flexDirection: "row", alignItems: "center", gap: space.md, borderRadius: radius.lg, padding: space.lg },
  flex: { flex: 1 },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, borderWidth: 2, borderRadius: radius.lg, padding: space.lg, minHeight: 64 },
  legalList: { borderWidth: 2, borderRadius: radius.lg, overflow: "hidden" },
  legalRow: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, minHeight: 52 },
});
