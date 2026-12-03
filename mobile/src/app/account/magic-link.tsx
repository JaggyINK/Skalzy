import { EmailLinkScreen } from "../../features/account/EmailLinkScreen";
import { sendMagicLink } from "../../services/auth/authService";

/** Connexion sans mot de passe : un lien par email ramène dans l'app (skalzy://auth/callback). */
export default function MagicLink() {
  return (
    <EmailLinkScreen
      title="Connexion par lien magique ✨"
      subtitle="Pas de mot de passe à retenir : on t'envoie un lien, tu cliques, c'est fait."
      submitLabel="Envoyer le lien"
      sentTitle="Lien envoyé ! 📬"
      sentSubtitle={(email) => `Clique sur le lien reçu à ${email} pour te connecter.`}
      send={sendMagicLink}
    />
  );
}
