import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";

import { checkRedeem, normalizeReferralCode, REDEEM_ERROR_TEXT, REFEREE_BONUS_DAYS, REFERRAL_CODE_LENGTH } from "../lib/referral";
import { useAccount } from "../store/accountStore";
import { useEntitlements, useMyReferralCode } from "../store/entitlementsStore";
import { fonts, HIT, radius, space } from "../theme/tokens";
import { useColors } from "../theme/useTheme";
import { Button } from "./Button";
import { Txt } from "./Txt";
import { IconText } from "./Icon";

interface ReferralCodeInputProps {
  /** Replié derrière un lien « J'ai un code de parrainage » (déplié si un code arrive d'un lien). */
  collapsible?: boolean;
}

/** Champ « J'ai un code de parrainage » : le filleul gagne 3 jours de Pro, une seule fois. */
export function ReferralCodeInput({ collapsible = false }: ReferralCodeInputProps) {
  const c = useColors();
  const pending = useEntitlements((s) => s.pendingReferralCode);
  const redeemedCode = useEntitlements((s) => s.redeemedCode);
  const ownCode = useMyReferralCode();
  const referredOnServer = useAccount((s) => !!s.profile?.referredBy);
  const awaitingServer = useAccount((s) => s.queue.some((op) => op.type === "redeem"));
  const signedIn = useAccount((s) => s.userId !== null);
  const redeem = useEntitlements((s) => s.redeemReferral);
  const [open, setOpen] = useState(!collapsible || !!pending);
  const [code, setCode] = useState(pending ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Un code peut arriver après coup par un lien skalzy.app/r/<code> :
  // on ajuste l'état pendant le rendu plutôt que dans un effet (pas de rendu en cascade).
  const [previousPending, setPreviousPending] = useState(pending);
  if (pending !== previousPending) {
    setPreviousPending(pending);
    if (pending) {
      setCode(pending);
      setOpen(true);
    }
  }

  if (redeemedCode || referredOnServer) {
    return (
      <Animated.View entering={FadeIn} style={[styles.done, { backgroundColor: c.tint, borderColor: c.progress }]}>
        <IconText icon="party" iconSize={24} variant="bodyBold">
          {redeemedCode ? `Code ${redeemedCode} activé` : "Parrainage activé"}
        </IconText>
        <Txt variant="caption" muted>
          {awaitingServer
            ? `Code enregistré : tes ${REFEREE_BONUS_DAYS} jours de Skalzy Pro arriveront ${signedIn ? "dès le retour du réseau" : "dès que tu auras créé ton compte"}.`
            : `${REFEREE_BONUS_DAYS} jours de Skalzy Pro offerts.`}
        </Txt>
      </Animated.View>
    );
  }

  if (!open) {
    return (
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" style={styles.link} hitSlop={8}>
        <IconText icon="gift" iconSize={24} variant="bodyBold" color={c.accent} center>
          J’ai un code de parrainage
        </IconText>
      </Pressable>
    );
  }

  const submit = async () => {
    const local = checkRedeem(code, ownCode ?? "", false);
    if (local) {
      setError(REDEEM_ERROR_TEXT[local]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    setBusy(true);
    const result = await redeem(code);
    setBusy(false);
    if (result.ok) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    else {
      setError(REDEEM_ERROR_TEXT[result.error]);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
    }
  };

  return (
    <Animated.View entering={FadeInDown} style={[styles.box, { borderColor: c.line, backgroundColor: c.surface }]}>
      <IconText icon="gift" iconSize={24} variant="bodyBold">
        J’ai un code de parrainage
      </IconText>
      <Txt variant="caption" muted>
        Tu gagnes {REFEREE_BONUS_DAYS} jours de Skalzy Pro offerts.
      </Txt>
      <View style={styles.row}>
        <TextInput
          value={code}
          onChangeText={(t) => {
            setCode(normalizeReferralCode(t).slice(0, REFERRAL_CODE_LENGTH));
            setError(null);
          }}
          placeholder="EX : K7PQ2M"
          placeholderTextColor={c.muted}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={REFERRAL_CODE_LENGTH}
          returnKeyType="done"
          onSubmitEditing={submit}
          accessibilityLabel="Code de parrainage"
          style={[styles.input, { color: c.ink, borderColor: error ? c.error : c.line, backgroundColor: c.bg }]}
        />
        <Button label={busy ? "…" : "Valider"} onPress={submit} disabled={busy || code.length === 0} style={styles.button} />
      </View>
      {error && (
        <Txt variant="caption" color={c.errorDark} accessibilityLiveRegion="polite">
          {error}
        </Txt>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  link: { minHeight: HIT, justifyContent: "center" },
  box: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: space.sm, alignSelf: "stretch" },
  done: { borderWidth: 2, borderRadius: radius.lg, padding: space.md, gap: 2, alignSelf: "stretch" },
  row: { flexDirection: "row", gap: space.sm, alignItems: "flex-start" },
  input: {
    flex: 1,
    minHeight: HIT + 6,
    borderWidth: 2,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontFamily: fonts.black,
    fontSize: 18,
    letterSpacing: 2,
  },
  button: { minWidth: 110 },
});
