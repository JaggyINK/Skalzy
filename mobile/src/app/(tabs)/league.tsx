import { router } from "expo-router";
import { memo, useCallback, useEffect, useMemo, useRef } from "react";
import { FlatList, type ListRenderItem, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../../components/Button";
import { Puffy } from "../../components/Puffy";
import { Txt } from "../../components/Txt";
import { LeagueBadge } from "../../features/social/LeagueBadge";
import { LeagueResultOverlay } from "../../features/social/LeagueResultOverlay";
import { PuffyAvatar } from "../../features/social/PuffyAvatar";
import { useLeague } from "../../features/social/useLeague";
import { useNow } from "../../hooks/useNow";
import { formatDuration } from "../../lib/gamification";
import {
  formatCountdown,
  isRecentResult,
  LEAGUE_TIERS,
  type LeagueMember,
  leagueEndsAt,
  type LeagueView,
  MAX_TIER,
  promotionGap,
  rankLabel,
  spokenCountdown,
  tierInfo,
  zoneBoundaries,
} from "../../lib/social/league";
import { refreshLeague, socialApi, SOCIAL_ERROR_TEXT } from "../../services/social";
import { IconButton } from "../../components/IconButton";
import { showToast } from "../../components/Toast";
import { openPlayerMenu, openPlayerProfile } from "../../features/social/playerMenu";
import { useAccount } from "../../store/accountStore";
import { useSocial } from "../../store/socialStore";
import { FONT_SCALE, fonts, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { IconText, type IconName } from "../../components/Icon";

/** Ligue hebdomadaire : badge, compte à rebours jusqu'à lundi 00:00 (Paris), classement du groupe et zones. */
export default function League() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { mode, league, fetchedAt, loading, error, refresh } = useLeague();
  const demo = useSocial((s) => s.demo);
  const seenResultWeek = useSocial((s) => s.seenResultWeek);
  const markResultSeen = useSocial((s) => s.markResultSeen);
  const now = useNow(30_000);

  // Semaine terminée pendant que l'écran est ouvert : on relit (nouveau groupe, résultat de la semaine).
  const endsAt = leagueEndsAt(league, now);
  const reloadedFor = useRef<number | null>(null);
  useEffect(() => {
    if (mode !== "account" || !league || league.endsAt > now || reloadedFor.current === league.endsAt) return;
    reloadedFor.current = league.endsAt;
    void refresh();
  }, [mode, league, now, refresh]);

  const result = league?.lastResult ?? null;
  const showResult = !!result && result.weekStart !== seenResultWeek && (demo || isRecentResult(result, now));

  if (mode !== "account") return <GuestLeague configured={mode === "guest"} topInset={insets.top} />;

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <LeagueList
        league={league}
        endsAt={endsAt}
        now={now}
        topInset={insets.top}
        bottomInset={insets.bottom}
        loading={loading}
        onRefresh={() => void refresh()}
        notice={
          error && league
            ? error === "offline"
              ? { icon: "offline", text: `Hors ligne : classement d'il y a ${formatDuration(Math.max(60_000, now - (fetchedAt ?? now)))}` }
              : { icon: "warning", text: SOCIAL_ERROR_TEXT[error] }
            : null
        }
        emptyText={error && !league ? SOCIAL_ERROR_TEXT[error] : null}
      />
      {showResult && result && <LeagueResultOverlay result={result} onClose={() => markResultSeen(result.weekStart)} />}
    </View>
  );
}

/** Bandeau sous l'en-tête (hors ligne, erreur). */
interface LeagueNotice {
  icon: IconName;
  text: string;
}

interface LeagueListProps {
  league: LeagueView | null;
  endsAt: number;
  now: number;
  topInset: number;
  bottomInset: number;
  loading: boolean;
  onRefresh: () => void;
  notice: LeagueNotice | null;
  emptyText: string | null;
}

function LeagueList({ league, endsAt, now, topInset, bottomInset, loading, onRefresh, notice, emptyText }: LeagueListProps) {
  const c = useColors();
  const members = useMemo(() => league?.members ?? [], [league]);
  const bounds = useMemo(() => zoneBoundaries(members), [members]);
  const tier = league?.tier ?? 1;

  const renderItem = useCallback<ListRenderItem<LeagueMember>>(
    ({ item, index }) => (
      <>
        {index === 0 && item.zone === "promotion" && (
          <ZoneLabel kind="promotion" text={`▲ Zone de promotion : le top ${bounds.promotionEnd} monte en ${tierInfo(tier + 1).name}`} />
        )}
        {index === bounds.relegationStart && index > 0 && (
          <ZoneLabel kind="relegation" text={`▼ Zone de relégation : retour en ${tierInfo(tier - 1).name}`} />
        )}
        <MemberRow member={item} index={index} />
      </>
    ),
    [bounds, tier],
  );

  return (
    <FlatList
      data={members}
      keyExtractor={(m) => m.userId || String(m.rank)}
      renderItem={renderItem}
      contentContainerStyle={[styles.list, { paddingTop: topInset + space.md, paddingBottom: bottomInset + space.xxl }]}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={onRefresh} tintColor={c.accent} />}
      initialNumToRender={12}
      ListHeaderComponent={<LeagueHeader league={league} endsAt={endsAt} now={now} notice={notice} />}
      ListEmptyComponent={
        league?.status === "hors_ligue" ? (
          <OutsideLeague />
        ) : !league ? (
          <View style={styles.empty}>
            <Puffy size={120} pose="reflechit" />
            <Txt variant="body" muted center>
              {emptyText ?? "Puffy cherche ton groupe…"}
            </Txt>
          </View>
        ) : undefined
      }
    />
  );
}

const LeagueHeader = memo(function LeagueHeader({ league, endsAt, now, notice }: { league: LeagueView | null; endsAt: number; now: number; notice: LeagueNotice | null }) {
  const c = useColors();
  const tier = league?.tier ?? 1;
  const info = tierInfo(tier);
  const left = Math.max(0, endsAt - now);
  const me = league?.members.find((m) => m.isMe) ?? null;
  const gap = league ? promotionGap(league.members, league.promotionCount) : null;
  const missingPseudo = useAccount((s) => s.profile !== null && !s.profile.pseudo);

  return (
    <View style={styles.header}>
      <Txt variant="title" accessibilityRole="header">
        Ligue
      </Txt>
      <Animated.View entering={FadeInDown.duration(300)} style={[styles.hero, { backgroundColor: c.surface, borderColor: c.line }]}>
        <LeagueBadge tier={tier} size={92} />
        <View style={styles.flex}>
          <Txt variant="label" muted>
            Ta ligue
          </Txt>
          <Txt variant="title" numberOfLines={1}>
            {info.name}
          </Txt>
          <View
            style={[styles.chip, { backgroundColor: c.bg, borderColor: c.line }]}
            accessible
            accessibilityLabel={`La semaine se termine dans ${spokenCountdown(left)}, lundi à minuit, heure de Paris`}
          >
            <IconText icon="hourglass" iconSize={16} gap={4} variant="caption" style={styles.bold}>
              Fin dans {formatCountdown(left)}
            </IconText>
          </View>
        </View>
      </Animated.View>

      <View style={styles.ladder} accessible accessibilityLabel={`Paliers : ${LEAGUE_TIERS.map((t) => t.name).join(", ")}. Tu es en ${info.name}.`}>
        {LEAGUE_TIERS.map((t) => (
          <View key={t.tier} style={[styles.rung, t.tier === tier && { borderColor: c.primary, backgroundColor: c.tint }]}>
            <LeagueBadge tier={t.tier} size={30} locked={t.tier > tier} decorative />
          </View>
        ))}
      </View>

      {missingPseudo && (
        <View style={[styles.meCard, { backgroundColor: c.surface, borderColor: c.line, gap: space.sm }]}>
          <Txt variant="bodyBold">Choisis ton pseudo</Txt>
          <Txt variant="caption" muted>
            {"Pour l'instant, les autres te voient comme « Anonyme ». Ton pseudo est unique : réserve-le vite !"}
          </Txt>
          <Button label="Choisir mon pseudo" onPress={() => router.navigate("/profile")} />
        </View>
      )}

      {me && league && (
        <View style={[styles.meCard, { backgroundColor: c.tint, borderColor: c.primary }]} accessible>
          <Txt variant="bodyBold">
            Toi : {rankLabel(me.rank)} · {me.xp} XP cette semaine
          </Txt>
          <Txt variant="caption" muted>
            {me.zone === "promotion"
              ? tier < MAX_TIER
                ? `Tu es dans la zone de promotion. Garde le rythme jusqu'à lundi !`
                : "Tu es au sommet : la ligue Diamant !"
              : me.zone === "relegation"
                ? "Attention, zone de relégation : une leçon ou deux et tu remontes."
                : gap
                  ? `Encore ${gap} XP pour entrer dans la zone de promotion.`
                  : "Tu es à l'abri. Vise le top 7 !"}
          </Txt>
        </View>
      )}
      {notice && (
        <View style={[styles.notice, { backgroundColor: c.surface }]}>
          <IconText icon={notice.icon} iconSize={20} variant="caption" muted>
            {notice.text}
          </IconText>
        </View>
      )}
    </View>
  );
});

/** Signaler ou bloquer un joueur du groupe (un joueur bloqué reste classé, mais masqué). */
function openMemberMenu(member: LeagueMember) {
  openPlayerMenu(member, {
    onBlock: () => {
      void socialApi.blockUser(member.userId).then((result) => {
        if (!result.ok) return showToast(SOCIAL_ERROR_TEXT[result.error], "error");
        showToast(`${member.pseudo} est bloqué·e. Vous ne vous verrez plus dans Skalzy.`);
        void refreshLeague();
      });
    },
  });
}

function ZoneLabel({ kind, text }: { kind: "promotion" | "relegation"; text: string }) {
  const c = useColors();
  return (
    <Txt variant="label" color={kind === "promotion" ? c.accent : c.error} style={styles.zoneLabel} accessibilityRole="header">
      {text}
    </Txt>
  );
}

const MemberRow = memo(function MemberRow({ member, index }: { member: LeagueMember; index: number }) {
  const c = useColors();
  const zoneColor = member.zone === "promotion" ? c.success : member.zone === "relegation" ? c.error : c.line;
  const zoneText = member.zone === "promotion" ? ", zone de promotion" : member.zone === "relegation" ? ", zone de relégation" : "";
  return (
    <Animated.View entering={FadeInDown.delay(Math.min(index, 10) * 30).duration(260)}>
      <Pressable
        // Toucher un autre joueur ouvre son profil public.
        onPress={!member.isMe && member.userId ? () => openPlayerProfile(member.userId) : undefined}
        disabled={member.isMe || !member.userId}
        accessibilityRole={!member.isMe && member.userId ? "button" : undefined}
        accessibilityHint={!member.isMe && member.userId ? "Ouvre son profil" : undefined}
        style={({ pressed }) => [
          styles.row,
          { borderColor: member.isMe ? c.primary : c.line, backgroundColor: member.isMe ? c.tint : c.bg },
          member.zone === "relegation" && !member.isMe && { backgroundColor: c.errorTint },
          pressed && { opacity: 0.7 },
        ]}
        accessible
        accessibilityLabel={`${rankLabel(member.rank)}, ${member.isMe ? "toi" : member.pseudo}, ${member.xp} XP${zoneText}`}
        // La ligne est lue d'un bloc par VoiceOver : le menu « … » passe par une action (règle App Store 1.2).
        accessibilityActions={!member.isMe && member.userId ? [{ name: "menu", label: "Voir le profil, signaler ou bloquer" }] : undefined}
        onAccessibilityAction={(e) => e.nativeEvent.actionName === "menu" && openMemberMenu(member)}
      >
        <View style={[styles.zoneBar, { backgroundColor: zoneColor }]} />
        <Txt maxFontSizeMultiplier={FONT_SCALE.compact} style={[styles.rank, { color: member.zone === "promotion" ? c.success : member.zone === "relegation" ? c.error : c.muted }]}>
          {member.rank}
        </Txt>
        <PuffyAvatar theme={member.theme} outfit={member.outfit} size={40} />
        <Txt variant="bodyBold" numberOfLines={1} style={styles.flex}>
          {member.pseudo}
        </Txt>
        {member.isMe && (
          <View style={[styles.youTag, { backgroundColor: c.primary }]}>
            <Txt maxFontSizeMultiplier={FONT_SCALE.badge} style={styles.youText} color={c.onPrimary}>
              TOI
            </Txt>
          </View>
        )}
        <Txt maxFontSizeMultiplier={FONT_SCALE.compact} style={styles.xp}>
          {member.xp} XP
        </Txt>
        {!member.isMe && member.userId ? (
          <IconButton
            symbol="ellipsis"
            size={18}
            onPress={() => openMemberMenu(member)}
            accessibilityLabel={`Options pour ${member.pseudo} : signaler ou bloquer`}
          />
        ) : null}
      </Pressable>
    </Animated.View>
  );
});

function OutsideLeague() {
  return (
    <View style={styles.empty}>
      <Puffy size={130} pose="reflechit" />
      <Txt variant="heading" center>
        Termine une leçon pour rejoindre la ligue
      </Txt>
      <Txt variant="body" muted center>
        Ton groupe de la semaine se forme dès ton premier XP. Les 7 premiers montent, les 5 derniers descendent.
      </Txt>
      <Button label="C'est parti" onPress={() => router.navigate("/learn")} />
    </View>
  );
}

function GuestLeague({ configured, topInset }: { configured: boolean; topInset: number }) {
  const c = useColors();
  return (
    <View style={[styles.root, styles.guest, { backgroundColor: c.bg, paddingTop: topInset + space.xl }]}>
      <View style={styles.guestBadges} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {[1, 3, 5, 7].map((t, i) => (
          <Animated.View key={t} entering={FadeInDown.delay(80 * i).duration(320)}>
            <LeagueBadge tier={t} size={58} decorative />
          </Animated.View>
        ))}
      </View>
      <Puffy size={130} pose="bravo" />
      <Txt variant="title" center accessibilityRole="header">
        Rejoins les ligues
      </Txt>
      <Txt variant="body" muted center>
        Chaque semaine, affronte 30 apprenants avec tes XP. Le top 7 monte d’une ligue, de Bronze jusqu’à Diamant.
      </Txt>
      {configured ? (
        <>
          <Button label="Créer mon compte" onPress={() => router.push("/account")} />
          <Txt variant="caption" muted center>
            Gratuit. Ta progression actuelle est gardée.
          </Txt>
        </>
      ) : (
        <Txt variant="bodyBold" center>
          Les ligues arrivent très bientôt.
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  list: { paddingHorizontal: space.lg, gap: space.sm },
  header: { gap: space.md, marginBottom: space.sm },
  hero: { flexDirection: "row", alignItems: "center", gap: space.lg, borderWidth: 2, borderRadius: radius.lg, padding: space.lg },
  chip: { alignSelf: "flex-start", borderWidth: 2, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4, marginTop: space.xs },
  bold: { fontFamily: fonts.extrabold },
  ladder: { flexDirection: "row", justifyContent: "space-between" },
  rung: { borderWidth: 2, borderColor: "transparent", borderRadius: radius.md, padding: 3 },
  meCard: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: 2 },
  notice: { borderRadius: radius.md, padding: space.md },
  zoneLabel: { marginTop: space.sm, marginBottom: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingVertical: space.sm,
    paddingRight: space.md,
    minHeight: 60,
    overflow: "hidden",
  },
  zoneBar: { width: 5, alignSelf: "stretch" },
  rank: { width: 26, textAlign: "center", fontFamily: fonts.black, fontSize: 17, lineHeight: 22 },
  youTag: { borderRadius: radius.pill, paddingHorizontal: space.sm, paddingVertical: 2 },
  youText: { fontFamily: fonts.black, fontSize: 11, lineHeight: 15, letterSpacing: 0.6 },
  xp: { fontFamily: fonts.black, fontSize: 15, lineHeight: 20 },
  flex: { flex: 1 },
  empty: { alignItems: "center", gap: space.md, paddingVertical: space.xl },
  guest: { alignItems: "center", paddingHorizontal: space.xl, gap: space.md },
  guestBadges: { flexDirection: "row", gap: space.md },
});
