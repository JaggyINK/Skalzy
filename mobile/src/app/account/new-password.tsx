import * as Haptics from "expo-haptics";
import { Redirect } from "expo-router";
import { useState } from "react";

import { Button } from "../../components/Button";
import { AuthScaffold } from "../../features/account/AuthScaffold";
import { TextField } from "../../features/account/TextField";
import { useAuthAction } from "../../features/account/useAuthAction";
import { useCloseAccount } from "../../features/account/useCloseAccount";
import { isRecoveryPending, updatePassword } from "../../services/auth/authService";
import { PASSWORD_MIN_LENGTH, validatePassword, validatePasswordConfirmation } from "../../services/auth/validation";

/** Après le lien « mot de passe oublié » : choisir un nouveau mot de passe. */
export default function NewPassword() {
  const close = useCloseAccount();
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<{ password?: string | null; confirmation?: string | null }>({});
  const [done, setDone] = useState(false);
  const { busy, error, run } = useAuthAction();
  // Ouvert sans lien « mot de passe oublié » valide (lien direct) : retour à l'accueil du compte.
  const [allowed] = useState(() => isRecoveryPending());

  const submit = async () => {
    const next = {
      password: validatePassword(password, "signup"),
      confirmation: validatePasswordConfirmation(password, confirmation),
    };
    setErrors(next);
    if (next.password || next.confirmation) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    const outcome = await run(() => updatePassword(password));
    if (outcome?.ok) setDone(true);
  };

  if (!allowed && !done) return <Redirect href="/account" />;

  if (done) {
    return (
      <AuthScaffold root title="Mot de passe changé" subtitle="C'est noté. Tu peux reprendre tes leçons." pose="fete" puffySize={160}>
        <Button label="Continuer" onPress={close} />
      </AuthScaffold>
    );
  }

  return (
    <AuthScaffold root title="Nouveau mot de passe" subtitle="Choisis-en un que tu retiendras (ou laisse ton iPhone s'en souvenir)." pose="reflechit" puffySize={110} banner={error}>
      <TextField
        label="Nouveau mot de passe"
        secure
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          setErrors((e) => ({ ...e, password: null }));
        }}
        error={errors.password}
        hint={`${PASSWORD_MIN_LENGTH} caractères minimum, avec une lettre et un chiffre.`}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        autoFocus
      />
      <TextField
        label="Confirme-le"
        secure
        value={confirmation}
        onChangeText={(t) => {
          setConfirmation(t);
          setErrors((e) => ({ ...e, confirmation: null }));
        }}
        error={errors.confirmation}
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Button label={busy ? "Un instant…" : "Enregistrer"} onPress={submit} disabled={busy} />
    </AuthScaffold>
  );
}
