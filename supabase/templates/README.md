# Modèles d'emails (Supabase Auth)

À coller dans Supabase → **Authentication → Emails → Templates** : pour chaque modèle, remplacer le **Subject** et
le **Body** (onglet *Source*) par le fichier correspondant. Envoi par Brevo (SMTP), expéditeur `Skalzy <noreply@skalzy.app>`.

| Modèle Supabase | Fichier | Sujet |
|---|---|---|
| Confirm sign up | `confirmation.html` | Confirme ton adresse email Skalzy |
| Invite user | `invite.html` | Ton invitation sur Skalzy |
| Magic link or OTP | `magic_link.html` | Ton lien de connexion Skalzy |
| Change email address | `email_change.html` | Confirme ta nouvelle adresse Skalzy |
| Reset password | `recovery.html` | Ton nouveau mot de passe Skalzy |
| Reauthentication | `reauthentication.html` | Ton code de vérification Skalzy |

Les liens utilisent `{{ .ConfirmationURL }}` (adresse https de Supabase, qui renvoie ensuite vers `skalzy://auth/callback`) :
Gmail et d'autres messageries suppriment les liens directs en `skalzy://`. L'image de Puffy est servie par skalzy.app.
