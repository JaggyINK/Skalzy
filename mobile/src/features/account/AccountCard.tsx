import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import Animated, { FadeIn, FadeInDown, LinearTransition } from "react-native-reanimated";

import { Button } from "../../components/Button";
import { IconButton } from "../../components/IconButton";
import { Txt } from "../../components/Txt";
import { useNow } from "../../hooks/useNow";
import { formatDuration } from "../../lib/gamification";
import {
  claimPseudo,
  formatPseudoDate,
  nextPseudoChangeAt,
  PSEUDO_COOLDOWN_DAYS,
  PSEUDO_REFUSED_TEXT,
  PSEUDO_TAKEN_TEXT,
} from "../../services/auth/pseudo";
import { OFFLINE_MESSAGE, GENERIC_MESSAGE } from "../../services/supabase/errors";
import { normalizePseudo, validatePseudo } from "../../services/auth/validation";
import { useSettings } from "../../store/settingsStore";
import { useAccount } from "../../store/accountStore";
import { radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";
import { PseudoField, usePseudoCheck } from "./PseudoField";
import { IconText, type IconName } from "../../components/Icon";

const PROVIDER_LABEL: Record<string, string> = { apple: "Apple", email: "Email" };

function useSyncLabel(): { icon: IconName; text: string } {
  const now = useNow(30_000);
  const status = useAccount((s) => s.syncStatus);
  const lastSyncAt = useAccount((s) => s.lastSyncAt);
  const pending = useAccount((s) => s.queue.length);
  if (status === "syncing") return { icon: "refresh", text: "Sauvegarde en cours…" };
  if (status === "offline") return { icon: "offline", text: "Hors ligne : ta progression sera envoyée au retour du réseau" };
  if (status === "error") return { icon: "warning", text: "Sauvegarde impossible pour l'instant. On réessaie bientôt." };
  if (pending > 0) return { icon: "hourglass", text: "Sauvegarde en attente" };
  if (lastSyncAt === null) return { icon: "cloud", text: "Progression liée à ton compte" };
  const ago = now - lastSyncAt;
  return { icon: "check", text: ago < 60_000 ? "Sauvegardé à l'instant" : `Sauvegardé il y a ${formatDuration(ago)}` };
}

/** Compte connecté : pseudo modifiable, email, état de la sauvegarde, message éventuel du serveur. */
export function AccountCard() {
  const c = useColors();
  const email = useAccount((s) => s.email);
  const provider = useAccount((s) => s.provider);
  const pseudo = useAccount((s) => s.profile?.pseudo ?? null);
  const profileLoaded = useAccount((s) => s.profile !== null);
  const notice = useAccount((s) => s.notice);
  const setNotice = useAccount((s) => s.setNotice);
  const syncLabel = useSyncLabel();
  const now = useNow(60_000);
  const nextChange = useAccount((s) => nextPseudoChangeAt(s.profile?.pseudoChangedAt, now));
  const [editing, setEditing] = useState(false);
  // Pas encore de pseudo (unique, obligatoire pour les ligues) : l'éditeur est ouvert d'office, une fois le
  // profil serveur lu (sinon un compte qui a déjà un pseudo verrait un champ vide juste après la connexion).
  const showEditor = editing || (profileLoaded && pseudo === null);

  return (
    <Animated.View layout={LinearTransition} style={[styles.card, { borderColor: c.line }]}>
      {showEditor ? (
        <PseudoEditor key={pseudo ?? "aucun"} initial={pseudo ?? ""} onDone={() => setEditing(false)} />
      ) : (
        <View style={styles.row}>
          <View style={styles.flex}>
            <Txt variant="label" muted>
              Pseudo
            </Txt>
            <Txt variant="heading" numberOfLines={1}>
              {pseudo ?? (profileLoaded ? "Choisis ton pseudo" : "…")}
            </Txt>
            {pseudo && nextChange ? (
              <Txt variant="caption" muted>
                Modifiable à nouveau le {formatPseudoDate(nextChange)}
              </Txt>
            ) : null}
          </View>
          {nextChange === null && profileLoaded ? (
            <IconButton symbol="pencil" onPress={() => setEditing(true)} accessibilityLabel="Modifier le pseudo" color={c.accent} />
          ) : null}
        </View>
      )}
      <View style={[styles.separator, { backgroundColor: c.line }]} />
      <View style={styles.row}>
        <View style={styles.flex}>
          <Txt variant="label" muted>
            Email
          </Txt>
          <Txt variant="body" numberOfLines={1} selectable>
            {email ?? "Masqué par Apple"}
          </Txt>
        </View>
        {provider && PROVIDER_LABEL[provider] ? (
          <View style={[styles.badge, { backgroundColor: c.surface }]}>
            <Txt variant="label" muted>
              {PROVIDER_LABEL[provider]}
            </Txt>
          </View>
        ) : null}
      </View>
      <IconText icon={syncLabel.icon} iconSize={18} variant="caption" muted accessibilityLiveRegion="polite">
        {syncLabel.text}
      </IconText>
      {notice ? (
        <Animated.View entering={FadeIn} style={[styles.notice, { backgroundColor: c.errorTint }]}>
          <Txt variant="caption" color={c.errorDark} style={styles.flex}>
            {notice}
          </Txt>
          <IconButton symbol="xmark" size={14} onPress={() => setNotice(null)} accessibilityLabel="Fermer le message" color={c.errorDark} />
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

function PseudoEditor({ initial, onDone }: { initial: string; onDone: () => void }) {
  const setPseudoLocally = useAccount((s) => s.setPseudoLocally);
  const [value, setValue] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const status = usePseudoCheck(value);

  const fail = (message: string) => {
    setError(message);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  };

  // Pseudo unique : enregistré tout de suite sur le serveur (pas de file hors ligne, sinon un doublon passerait).
  const send = async (pseudo: string) => {
    setSaving(true);
    const result = await claimPseudo(pseudo);
    setSaving(false);
    if (result === "taken") return fail(PSEUDO_TAKEN_TEXT);
    if (result === "invalid") return fail(PSEUDO_REFUSED_TEXT);
    if (result === "too_soon") return fail(`Tu as déjà changé de pseudo il y a moins de ${PSEUDO_COOLDOWN_DAYS} jours.`);
    if (result === "offline") return fail(OFFLINE_MESSAGE);
    if (result !== "ok") return fail(GENERIC_MESSAGE);
    // Remplacer un pseudo lance les 90 jours ; le premier choix, non.
    setPseudoLocally(pseudo, initial ? Date.now() : undefined);
    useSettings.getState().setPseudo(pseudo);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onDone();
  };

  const save = () => {
    const invalid = validatePseudo(value, true);
    if (invalid) return fail(invalid);
    const pseudo = normalizePseudo(value);
    if (pseudo === initial) return onDone();
    if (!initial) return void send(pseudo);
    const until = formatPseudoDate(Date.now() + PSEUDO_COOLDOWN_DAYS * 24 * 60 * 60 * 1000);
    Alert.alert(`Devenir « ${pseudo} » ?`, `Tu ne pourras plus changer de pseudo avant le ${until}.`, [
      { text: "Annuler", style: "cancel" },
      { text: "Confirmer", onPress: () => void send(pseudo) },
    ]);
  };

  return (
    <Animated.View entering={FadeInDown.duration(200)} style={styles.editor}>
      <PseudoField
        value={value}
        onChangeText={(t) => {
          setValue(t);
          setError(null);
        }}
        status={normalizePseudo(value) === initial ? "available" : status}
        error={error}
        onSubmitEditing={save}
        autoFocus={initial !== ""}
      />
      <View style={styles.editorActions}>
        {initial ? (
          <Pressable onPress={onDone} accessibilityRole="button" style={styles.cancel} hitSlop={8}>
            <Txt variant="bodyBold" muted>
              Annuler
            </Txt>
          </Pressable>
        ) : null}
        <Button label={saving ? "Enregistrement…" : "Enregistrer"} onPress={save} disabled={saving || status === "taken"} style={styles.save} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.lg, padding: space.lg, gap: space.md },
  row: { flexDirection: "row", alignItems: "center", gap: space.sm },
  flex: { flex: 1 },
  separator: { height: 2, borderRadius: 1 },
  badge: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 4 },
  notice: { flexDirection: "row", alignItems: "center", borderRadius: radius.md, paddingLeft: space.md, gap: space.xs },
  editor: { gap: space.md },
  editorActions: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: space.lg },
  cancel: { minHeight: 44, justifyContent: "center" },
  save: { minWidth: 150 },
});
