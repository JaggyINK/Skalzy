import { useLocalSearchParams } from "expo-router";

import { EmailLinkScreen } from "../../features/account/EmailLinkScreen";
import { sendPasswordReset } from "../../services/auth/authService";

/** Mot de passe oublié : lien par email, puis écran « nouveau mot de passe » dans l'app. */
export default function ForgotPassword() {
  const { email } = useLocalSearchParams<{ email?: string }>();
  return (
    <EmailLinkScreen
      title="Mot de passe oublié ?"
      subtitle="Ça arrive aux meilleurs. Donne ton email, on t'envoie un lien pour en choisir un nouveau."
      submitLabel="Envoyer le lien"
      sentTitle="C'est parti ! 📬"
      sentSubtitle={(to) => `Si un compte existe pour ${to}, tu vas recevoir un lien pour changer ton mot de passe.`}
      initialEmail={email ?? ""}
      send={sendPasswordReset}
    />
  );
}
