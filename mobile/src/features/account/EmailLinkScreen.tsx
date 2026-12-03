import * as Haptics from "expo-haptics";
import { useEffect, useState } from "react";
import { Linking } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import type { AuthOutcome } from "../../services/auth/authService";
import { normalizeEmail, validateEmail } from "../../services/auth/validation";
import { AuthScaffold } from "./AuthScaffold";
import { TextField } from "./TextField";
import { useAuthAction } from "./useAuthAction";
import { useCloseAccount } from "./useCloseAccount";

const RESEND_COOLDOWN_S = 60;

interface EmailLinkScreenProps {
  title: string;
  subtitle: string;
  submitLabel: string;
  sentTitle: string;
  sentSubtitle: (email: string) => string;
  initialEmail?: string;
  send: (email: string) => Promise<AuthOutcome>;
}

/** Écran « on t'envoie un lien par email » (lien magique, mot de passe oublié) avec renvoi limité. */
export function EmailLinkScreen({ title, subtitle, submitLabel, sentTitle, sentSubtitle, initialEmail = "", send }: EmailLinkScreenProps) {
  const close = useCloseAccount();
  const [email, setEmail] = useState(initialEmail);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const { busy, error, run } = useAuthAction();

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const submit = async (target = email) => {
    const invalid = validateEmail(target);
    setFieldError(invalid);
    if (invalid) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const outcome = await run(() => send(target));
    if (outcome?.ok) {
      setSentTo(normalizeEmail(target));
      setCooldown(RESEND_COOLDOWN_S);
    }
  };

  if (sentTo) {
    return (
      <AuthScaffold
        title={sentTitle}
        subtitle={sentSubtitle(sentTo)}
        pose="fete"
        puffySize={160}
        banner={error}
        footer={<Button label="Fermer" variant="ghost" onPress={close} />}
      >
        <Button label="Ouvrir Mail" onPress={() => void Linking.openURL("message://")} />
        <Button
          label={cooldown > 0 ? `Renvoyer dans ${cooldown} s` : busy ? "Envoi…" : "Renvoyer l'email"}
          variant="secondary"
          disabled={cooldown > 0 || busy}
          onPress={() => void submit(sentTo)}
        />
        <Txt variant="caption" muted center>
          Ouvre le lien sur cet iPhone : tu reviendras directement dans Skalzy. Pense à regarder dans les spams.
        </Txt>
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold title={title} subtitle={subtitle} pose="reflechit" puffySize={110} banner={error}>
      <TextField
        label="Email"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          setFieldError(null);
        }}
        error={fieldError}
        placeholder="toi@exemple.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType="emailAddress"
        returnKeyType="send"
        onSubmitEditing={() => void submit()}
        autoFocus
      />
      <Button label={busy ? "Envoi…" : submitLabel} onPress={() => void submit()} disabled={busy} />
    </AuthScaffold>
  );
}
