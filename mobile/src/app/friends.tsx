import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { memo, type ReactNode, useState } from "react";
import { ActionSheetIOS, Pressable, RefreshControl, ScrollView, Share, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "../components/Button";
import { IconButton } from "../components/IconButton";
import { Puffy } from "../components/Puffy";
import { SegmentedControl } from "../components/SegmentedControl";
import { Txt } from "../components/Txt";
import { TextField } from "../features/account/TextField";
import { ScreenNav } from "../features/motivation/ScreenNav";
import { PuffyAvatar } from "../features/social/PuffyAvatar";
import { useFriends, useFriendSearch } from "../features/social/useFriends";
import { useNow } from "../hooks/useNow";
import { dayKey } from "../lib/gamification";
import { addDays } from "../lib/motivation/days";
import { type FeedEntry, type FriendRequest, liveStreak, type PublicProfile, type SearchResult } from "../lib/social/friends";
import { referralLink, shareMessage } from "../lib/referral";
import { SOCIAL_ERROR_TEXT } from "../services/social";
import { useMyReferralCode } from "../store/entitlementsStore";
import { FONT_SCALE, fonts, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { IconText, type IconName } from "../components/Icon";

type Tab = "friends" | "requests" | "add";

/** Amis : classement de la semaine (série, XP), demandes reçues / envoyées, recherche par pseudo ou code ami. */
export default function Friends() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const friends = useFriends();
  const code = useMyReferralCode();
  const [tab, setTab] = useState<Tab>("friends");
  const incoming = friends.requests.incoming.length;

  const share = async () => {
    if (!code) return;
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Share.share({ message: shareMessage(code), url: referralLink(code) });
  };

  if (friends.mode !== "account") {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
        <ScreenNav title="Amis" />
        <View style={styles.guest}>
          <Puffy size={140} pose="bravo" />
          <Txt variant="title" center accessibilityRole="header">
            Apprends avec tes amis
          </Txt>
          <Txt variant="body" muted center>
            Ajoute tes amis par pseudo ou code ami, compare vos séries et vos XP de la semaine, et motivez-vous.
          </Txt>
          {friends.mode === "guest" ? (
            <Button label="Créer mon compte" onPress={() => router.push("/account")} />
          ) : (
            <Txt variant="bodyBold" center>
              Les amis arrivent très bientôt.
            </Txt>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top }]}>
      <ScreenNav
        title="Amis"
        right={code ? <IconButton symbol="square.and.arrow.up" onPress={() => void share()} accessibilityLabel="Partager mon code ami" color={c.accent} /> : undefined}
      />
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + space.xxl }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={friends.loading} onRefresh={() => void friends.refresh()} tintColor={c.accent} />}
      >
        <Animated.View entering={FadeInDown.duration(300)} style={[styles.codeCard, { backgroundColor: c.tint, borderColor: c.primary }]}>
          <View>
            <Txt variant="label" muted>
              Ton code ami
            </Txt>
            <Txt style={styles.code} accessibilityLabel={`Ton code ami : ${(code ?? "").split("").join(" ")}`}>
              {code ?? "······"}
            </Txt>
          </View>
          <Button label="Partager mon code ami" onPress={() => void share()} disabled={!code} style={styles.shareButton} />
        </Animated.View>

        <SegmentedControl
          accessibilityLabel="Amis"
          value={tab}
          onChange={setTab}
          options={[
            { id: "friends", label: "Amis" },
            { id: "requests", label: incoming > 0 ? `Demandes (${incoming})` : "Demandes" },
            { id: "add", label: "Ajouter" },
          ]}
        />

        {friends.message && (
          <Animated.View
            key={friends.message.text}
            entering={FadeIn.duration(200)}
            exiting={FadeOut.duration(150)}
            style={[styles.message, { backgroundColor: friends.message.tone === "success" ? c.tint : c.errorTint }]}
          >
            <Txt variant="caption" style={styles.flex}>
              {friends.message.text}
            </Txt>
            <IconButton symbol="xmark" size={12} onPress={friends.clearMessage} accessibilityLabel="Fermer le message" />
          </Animated.View>
        )}
        {friends.error && (
          <Txt variant="caption" muted center>
            {SOCIAL_ERROR_TEXT[friends.error]}
          </Txt>
        )}

        {tab === "friends" && <FriendsList feed={friends.feed} onAdd={() => setTab("add")} onRemove={friends.remove} onBlock={friends.block} />}
        {tab === "requests" && (
          <RequestsList
            incoming={friends.requests.incoming}
            outgoing={friends.requests.outgoing}
            onAccept={friends.accept}
            onRefuse={friends.refuse}
            onCancel={friends.cancel}
            onBlock={friends.block}
          />
        )}
        {tab === "add" && <AddFriends onSend={friends.send} onBlock={friends.block} />}
      </ScrollView>
    </View>
  );
}

/** Menu « … » d'un ami : retirer ou bloquer (feuille d'actions iOS, avec confirmation destructive). */
function openFriendMenu(profile: PublicProfile, actions: { onRemove?: (p: PublicProfile) => void; onBlock: (p: PublicProfile) => void }) {
  const options = [...(actions.onRemove ? ["Retirer des amis"] : []), "Bloquer", "Annuler"];
  ActionSheetIOS.showActionSheetWithOptions(
    {
      title: profile.pseudo,
      message: "Bloquer retire l'amitié et vous rend invisibles l'un pour l'autre.",
      options,
      destructiveButtonIndex: options.length - 2,
      cancelButtonIndex: options.length - 1,
    },
    (index) => {
      if (actions.onRemove && index === 0) actions.onRemove(profile);
      else if (index === options.length - 2) actions.onBlock(profile);
    },
  );
}

function FriendsList({
  feed,
  onAdd,
  onRemove,
  onBlock,
}: {
  feed: FeedEntry[];
  onAdd: () => void;
  onRemove: (p: PublicProfile) => void;
  onBlock: (p: PublicProfile) => void;
}) {
  const now = useNow(60_000);
  const today = dayKey(new Date(now));
  const yesterday = addDays(today, -1);
  const others = feed.filter((f) => !f.isMe);
  if (others.length === 0) {
    return (
      <View style={styles.empty}>
        <Puffy size={120} pose="reflechit" />
        <Txt variant="heading" center>
          Pas encore d’amis ici
        </Txt>
        <Txt variant="body" muted center>
          Cherche un pseudo ou partage ton code ami : à plusieurs, on garde sa série bien plus longtemps.
        </Txt>
        <Button label="Ajouter un ami" variant="secondary" onPress={onAdd} />
      </View>
    );
  }
  return (
    <View style={styles.list}>
      <Txt variant="label" muted>
        Classement de la semaine
      </Txt>
      {feed.map((f, i) => (
        <Animated.View key={f.userId} entering={FadeInDown.delay(Math.min(i, 8) * 40).duration(260)} layout={LinearTransition}>
          <PersonRow
            profile={f}
            rank={i + 1}
            isMe={f.isMe}
            detail={[
              { icon: "flame", text: `${liveStreak(f, today, yesterday)} j` },
              { icon: "bolt", text: `${f.weeklyXp} XP cette semaine` },
            ]}
            accessibilityDetail={`série de ${liveStreak(f, today, yesterday)} jours, ${f.weeklyXp} XP cette semaine`}
            onMenu={f.isMe ? undefined : () => openFriendMenu(f, { onRemove, onBlock })}
          />
        </Animated.View>
      ))}
    </View>
  );
}

function RequestsList({
  incoming,
  outgoing,
  onAccept,
  onRefuse,
  onCancel,
  onBlock,
}: {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  onAccept: (r: FriendRequest) => void;
  onRefuse: (r: FriendRequest) => void;
  onCancel: (r: FriendRequest) => void;
  onBlock: (p: PublicProfile) => void;
}) {
  const c = useColors();
  if (incoming.length === 0 && outgoing.length === 0) {
    return (
      <View style={styles.empty}>
        <Puffy size={110} pose="base" />
        <Txt variant="body" muted center>
          Aucune demande en attente.
        </Txt>
      </View>
    );
  }
  return (
    <View style={styles.list}>
      {incoming.length > 0 && (
        <Txt variant="label" muted accessibilityRole="header">
          Reçues
        </Txt>
      )}
      {incoming.map((r) => (
        <Animated.View key={`in-${r.userId}`} layout={LinearTransition} exiting={FadeOut.duration(150)}>
          <PersonRow profile={r} detail={[{ icon: "bolt", text: `${r.xp} XP au total` }]} onMenu={() => openFriendMenu(r, { onBlock })}>
            <View style={styles.actions}>
              <Button label="Accepter" onPress={() => onAccept(r)} style={styles.small} accessibilityLabel={`Accepter la demande de ${r.pseudo}`} />
              <Button
                label="Refuser"
                variant="secondary"
                onPress={() => onRefuse(r)}
                style={styles.small}
                accessibilityLabel={`Refuser la demande de ${r.pseudo}`}
              />
            </View>
          </PersonRow>
        </Animated.View>
      ))}
      {outgoing.length > 0 && (
        <Txt variant="label" muted accessibilityRole="header" style={incoming.length > 0 && styles.sectionGap}>
          Envoyées
        </Txt>
      )}
      {outgoing.map((r) => (
        <Animated.View key={`out-${r.userId}`} layout={LinearTransition} exiting={FadeOut.duration(150)}>
          <PersonRow profile={r} detail="En attente de réponse">
            <Button
              label="Annuler"
              variant="ghost"
              colorsOverride={{ face: "transparent", edge: "transparent", text: c.error }}
              onPress={() => onCancel(r)}
              style={styles.small}
              accessibilityLabel={`Annuler la demande envoyée à ${r.pseudo}`}
            />
          </PersonRow>
        </Animated.View>
      ))}
    </View>
  );
}

const FRIENDSHIP_LABEL: Record<Exclude<SearchResult["friendship"], null>, string> = {
  ami: "Ami",
  demande_envoyee: "Demandé",
  demande_recue: "Accepter",
};

function AddFriends({ onSend, onBlock }: { onSend: (p: SearchResult) => Promise<SearchResult["friendship"]>; onBlock: (p: PublicProfile) => void }) {
  const [input, setInput] = useState("");
  const search = useFriendSearch(input);
  const [sending, setSending] = useState<string | null>(null);

  const add = async (p: SearchResult) => {
    setSending(p.userId);
    const friendship = await onSend(p);
    setSending(null);
    search.update(p.userId, { friendship });
  };

  return (
    <View style={styles.list}>
      <TextField
        label="Rechercher"
        value={input}
        onChangeText={setInput}
        placeholder="Pseudo ou code ami (ex. K7PQ2M)"
        autoCapitalize="none"
        returnKeyType="search"
        hint="2 lettres minimum, ou un code ami de 6 caractères"
        accessibilityHint="Cherche un ami par son pseudo ou son code ami"
      />
      {search.query?.kind === "code" && (
        <Txt variant="caption" muted>
          Recherche du code ami {search.query.value}
        </Txt>
      )}
      {search.loading && (
        <Txt variant="caption" muted center>
          Puffy cherche…
        </Txt>
      )}
      {search.error && (
        <Txt variant="caption" muted center>
          {SOCIAL_ERROR_TEXT[search.error]}
        </Txt>
      )}
      {!search.loading && search.query && search.results.length === 0 && !search.error && (
        <Txt variant="body" muted center>
          Personne trouvé·e. Vérifie l’orthographe, ou demande son code ami.
        </Txt>
      )}
      {search.results.map((p) => (
        <Animated.View key={p.userId} entering={FadeIn.duration(200)} layout={LinearTransition}>
          <PersonRow
            profile={p}
            detail={[
              { icon: "bolt", text: `${p.xp} XP` },
              { icon: "flame", text: `${p.streak} j` },
            ]}
            accessibilityDetail={`${p.xp} XP, série de ${p.streak} jours`}
            onMenu={() =>
              openFriendMenu(p, {
                onBlock: (x) => {
                  onBlock(x);
                  search.update(x.userId, null);
                },
              })
            }
          >
            <Button
              label={sending === p.userId ? "…" : p.friendship ? FRIENDSHIP_LABEL[p.friendship] : "Ajouter"}
              variant={p.friendship === "ami" || p.friendship === "demande_envoyee" ? "secondary" : "primary"}
              disabled={sending !== null || p.friendship === "ami" || p.friendship === "demande_envoyee"}
              onPress={() => void add(p)}
              style={styles.small}
              accessibilityLabel={
                p.friendship === "ami"
                  ? `${p.pseudo} est déjà ton ami`
                  : p.friendship === "demande_envoyee"
                    ? `Demande déjà envoyée à ${p.pseudo}`
                    : p.friendship === "demande_recue"
                      ? `Accepter la demande de ${p.pseudo}`
                      : `Ajouter ${p.pseudo}`
              }
            />
          </PersonRow>
        </Animated.View>
      ))}
    </View>
  );
}

interface DetailPart {
  icon: IconName;
  text: string;
}

const detailText = (detail: string | readonly DetailPart[]) => (typeof detail === "string" ? detail : detail.map((p) => p.text).join(", "));

const PersonRow = memo(function PersonRow({
  profile,
  detail,
  accessibilityDetail,
  rank,
  isMe = false,
  onMenu,
  children,
}: {
  profile: PublicProfile;
  /** Texte simple, ou segments « icône + texte » (XP, série). */
  detail: string | readonly DetailPart[];
  accessibilityDetail?: string;
  rank?: number;
  isMe?: boolean;
  onMenu?: () => void;
  children?: ReactNode;
}) {
  const c = useColors();
  return (
    <View style={[styles.row, { borderColor: isMe ? c.primary : c.line, backgroundColor: isMe ? c.tint : c.bg }]}>
      <Pressable
        onLongPress={onMenu}
        disabled={!onMenu}
        style={styles.person}
        accessible
        accessibilityLabel={`${rank ? `${rank}e, ` : ""}${isMe ? "toi" : profile.pseudo}, ${accessibilityDetail ?? detailText(detail)}`}
        accessibilityActions={onMenu ? [{ name: "activate", label: "Options" }] : undefined}
        onAccessibilityAction={onMenu}
      >
        {rank !== undefined && (
          <Txt maxFontSizeMultiplier={FONT_SCALE.compact} style={[styles.rank, { color: c.muted }]}>
            {rank}
          </Txt>
        )}
        <PuffyAvatar theme={profile.theme} outfit={profile.outfit} size={42} />
        <View style={styles.flex}>
          <Txt variant="bodyBold" numberOfLines={1}>
            {isMe ? "Toi" : profile.pseudo}
          </Txt>
          {typeof detail === "string" ? (
            <Txt variant="caption" muted numberOfLines={1}>
              {detail}
            </Txt>
          ) : (
            <View style={styles.detailRow}>
              {detail.map((part) => (
                <IconText key={part.text} icon={part.icon} iconSize={16} gap={3} variant="caption" muted numberOfLines={1}>
                  {part.text}
                </IconText>
              ))}
            </View>
          )}
        </View>
      </Pressable>
      {children}
      {onMenu && <IconButton symbol="ellipsis" onPress={onMenu} accessibilityLabel={`Options pour ${profile.pseudo}`} />}
    </View>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1 },
  detailRow: { flexDirection: "row", alignItems: "center", gap: space.sm, overflow: "hidden" },
  scroll: { paddingHorizontal: space.lg, gap: space.md, paddingTop: space.sm },
  codeCard: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  code: { fontFamily: fonts.black, fontSize: 28, lineHeight: 34, letterSpacing: 4 },
  shareButton: { alignSelf: "stretch" },
  message: { flexDirection: "row", alignItems: "center", borderRadius: radius.md, paddingLeft: space.md, gap: space.xs },
  list: { gap: space.sm },
  sectionGap: { marginTop: space.md },
  empty: { alignItems: "center", gap: space.md, paddingVertical: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm, borderWidth: 2, borderRadius: radius.md, padding: space.sm, minHeight: 64 },
  person: { flex: 1, flexDirection: "row", alignItems: "center", gap: space.md },
  rank: { width: 22, textAlign: "center", fontFamily: fonts.black, fontSize: 16, lineHeight: 21 },
  actions: { gap: space.xs },
  small: { minWidth: 104 },
  flex: { flex: 1 },
  guest: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: space.xl, gap: space.md },
});
