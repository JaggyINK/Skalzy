# Mettre en place Supabase pour Skalzy

Guide pas à pas. Compte environ 30 minutes. Tu n'as besoin que de ton navigateur, du dashboard Supabase
(https://supabase.com/dashboard) et, pour l'étape Apple, de ton compte Apple Developer.

Fichiers concernés :

| Fichier | Rôle |
|---|---|
| `supabase/migrations/0001_initial.sql` | Crée les tables, la sécurité (RLS) et les fonctions. **C'est lui que tu colles dans Supabase.** |
| `supabase/tests/0001_initial.test.sql` | Vérifie que tout marche. Ne laisse aucune donnée derrière lui. |
| `supabase/tests/_auth_stub.sql` | Uniquement pour les tests sur un ordinateur. **Ne jamais l'exécuter sur Supabase.** |
| `supabase/migrations/0002_gamification_social.sql` | Gemmes et boutique côté serveur, ligues, amis, achats. Voir [Migration 0002](#migration-0002--gemmes-ligues-amis-achats). |
| `supabase/tests/0002_gamification_social.test.sql` | Vérifie la migration 0002. |
| `supabase/migrations/0003_gem_packs_skins.sql` | Packs de gemmes achetables, 12 nouvelles tenues. Voir [Migration 0003](#migration-0003--packs-de-gemmes-et-nouvelles-tenues). |
| `supabase/tests/0003_gem_packs_skins.test.sql` | Vérifie la migration 0003. |
| `supabase/migrations/0004_anonymous_purchases.sql` | Achats faits en invité livrés au compte créé ensuite. Voir [Migration 0004](#migration-0004--achats-faits-en-invité). |
| `supabase/tests/0004_anonymous_purchases.test.sql` | Vérifie la migration 0004. |
| `supabase/migrations/0005_claim_purchases.sql` | L'app réclame les achats faits en invité juste après la création du compte. Voir [Migration 0005](#migration-0005--réclamer-les-achats-faits-en-invité). |
| `supabase/tests/0005_claim_purchases.test.sql` | Vérifie la migration 0005. |
| `supabase/functions/revenuecat-webhook/`, `supabase/functions/delete-account/`, `supabase/functions/claim-purchases/` | Petites fonctions serveur (Edge Functions) : achats RevenueCat, suppression de compte avec révocation Apple, achats d'invité réclamés après la connexion. |

> Les noms de menus ci-dessous sont ceux du dashboard Supabase fin 2026. Si un libellé a un peu changé,
> cherche le mot-clé indiqué en **gras** dans la barre latérale.

---

## Étape 1 : créer les tables (SQL Editor)

1. Ouvre ton projet Skalzy dans le dashboard Supabase.
2. Dans la barre latérale de gauche, clique sur **SQL Editor** (icône `>_`).
3. Clique sur **+ New query** (en haut à gauche de l'éditeur), puis choisis **Create a new snippet** si on te le propose.
4. Ouvre le fichier `supabase/migrations/0001_initial.sql` sur ton Mac, sélectionne tout (⌘A), copie (⌘C).
5. Colle-le dans l'éditeur (⌘V).
6. Clique sur **Run** en bas à droite (ou ⌘↩).
7. Supabase peut afficher une fenêtre **« Potential issue detected »** parce que le script contient des
   `drop trigger` / `drop policy` (il supprime puis recrée ses propres règles, rien d'autre).
   Clique sur **Run this query**.
8. Résultat attendu en bas : **« Success. No rows returned »**.

Tu peux relancer ce script plusieurs fois sans danger : il ne crée que ce qui manque et remet les règles
de sécurité à jour. Il n'efface aucune donnée.

**Astuce :** renomme le snippet (clic sur son nom dans la liste de gauche) en « 0001 initial » pour le retrouver.

### Ce que ça crée

| Table | Contenu |
|---|---|
| `profiles` | Un profil par compte : pseudo, thème, objectif, code de parrainage (6 caractères), parrain, fin du Pro offert, fin des vies illimitées (`energy_until`) |
| `user_stats` | XP total, série (nombre + dernier jour), vies, vies achetées, révisions du jour, dernier module |
| `lesson_completions`, `module_starts`, `quiz_results`, `game_completions` | Leçons terminées, modules démarrés (limite de 3 en gratuit), quiz réussis (= badges), mini-jeux |
| `daily_xp` | XP gagnés chaque jour (calendrier de série, stats) |
| `missed_exercises` | Exercices ratés, ressortis en révision |
| `referrals` | Parrainages : parrain, filleul, date, jours crédités |
| `purchases_ledger` | Registre des achats, prêt pour RevenueCat (pas encore branché) |

Le profil et la ligne `user_stats` sont **créés automatiquement** à chaque inscription.

Fonctions que l'app pourra appeler :

- `redeem_referral(code)` : utilise un code de parrainage. Le filleul gagne 3 jours de Pro (une seule fois), le parrain 1 jour.
  Réponses possibles :
  - `ok` : jours crédités ;
  - `code_invalide` : code mal formé ou inexistant ;
  - `propre_code` : c'est son propre code ;
  - `deja_utilise` : ce compte a déjà utilisé un code ;
  - `trop_tard` : le compte a été créé il y a plus de 7 jours ;
  - `croise` : le parrain visé a lui-même été parrainé par ce compte (A parraine B, puis B voudrait parrainer A).
- `delete_my_account()` : supprime le compte connecté et toutes ses données (obligatoire pour l'App Store).

---

## Étape 2 : les adresses de retour vers l'app (URL Configuration)

Quand tu cliques sur un lien magique reçu par email, Supabase doit pouvoir te renvoyer dans l'app.

1. Barre latérale : **Authentication**.
2. Dans le menu de la section Authentication, sous **Configuration**, clique sur **URL Configuration**.
3. **Site URL** : mets `https://skalzy.app` (ou laisse la valeur actuelle tant que le domaine n'est pas acheté).
4. Dans **Redirect URLs**, clique sur **Add URL**, saisis exactement :
   ```
   skalzy://**
   ```
   puis **Save URLs**.
5. Pendant le développement avec Expo, ajoute aussi `exp://**` de la même manière (tu pourras l'enlever au lancement).

---

## Étape 3 : connexion par email et lien magique

1. **Authentication** → sous **Configuration**, clique sur **Sign In / Providers**.
2. Ouvre **Email** dans la liste des fournisseurs.
3. Vérifie que **Enable Email provider** est activé.
4. **Confirm email** : laisse-le activé (l'utilisateur confirme son adresse avant de se connecter).
5. Clique sur **Save**.

Le lien magique n'a pas d'interrupteur séparé : il fonctionne dès que le fournisseur Email est actif.
Pour personnaliser l'email reçu : **Authentication** → **Emails** → onglet **Templates** → **Magic Link**
(tutoiement, ton Skalzy). Tu peux y ajouter `{{ .Token }}` pour afficher aussi un code à 6 chiffres, pratique
si le lien s'ouvre sur un autre appareil que l'iPhone.

> Le service d'email intégré de Supabase est limité à quelques emails par heure. Avant la bêta TestFlight,
> configure un vrai serveur d'envoi : **Authentication** → **Emails** → onglet **SMTP Settings**.

---

## Étape 4 : Sign in with Apple (connexion native iOS)

Skalzy utilise la **feuille native d'Apple** (le bouton noir « Se connecter avec Apple » d'iOS). L'app reçoit
un jeton d'Apple et le transmet à Supabase. Ce flux natif demande beaucoup moins de réglages que la version web.

### Côté Apple Developer (https://developer.apple.com/account)

1. **Certificates, Identifiers & Profiles** → **Identifiers**.
2. Clique sur l'identifiant de l'app **`app.skalzy.ios`** (s'il n'existe pas encore, EAS Build le créera au premier build ;
   reviens ensuite ici).
3. Dans la liste **Capabilities**, coche **Sign In with Apple**, garde **Enable as a primary App ID**, puis **Save**.

C'est tout pour le flux natif. **Pas besoin** de :
- créer un **Services ID** (seulement pour la connexion Apple sur un site web) ;
- renseigner des domaines ou des « Return URLs » chez Apple ;
- générer une clé `.p8` pour la connexion elle-même.

Côté app (pour le développeur iOS) : `"usesAppleSignIn": true` dans la section `ios` de `app.json`,
puis `expo-apple-authentication` et `supabase.auth.signInWithIdToken({ provider: 'apple', token })`.

> ⚠️ **Exception à prévoir avant la soumission :** Apple exige qu'à la suppression d'un compte créé avec
> Sign in with Apple, l'app **révoque** le jeton Apple. Cela demandera une clé `.p8`
> (**Certificates, Identifiers & Profiles** → **Keys**, case **Sign in with Apple**) utilisée par une petite fonction
> serveur. La clé `.p8` ne se télécharge **qu'une seule fois** : range-la dans ton gestionnaire de mots de passe.

### Côté Supabase

1. **Authentication** → **Sign In / Providers** → ouvre **Apple**.
2. Active **Enable Sign in with Apple**.
3. Dans **Client IDs**, saisis : `app.skalzy.ios`
   (si un jour tu ajoutes la connexion Apple sur le web, tu mettras aussi le Services ID ici, séparé par une virgule).
4. Laisse vide **Secret Key (for OAuth)** : il ne sert qu'au flux web.
5. Clique sur **Save**.

---

## Étape 5 : les clés API, et la règle d'or

Les clés sont dans **Project Settings** (roue crantée en bas de la barre latérale) → **API Keys**.

| Clé | Où elle va | Partage |
|---|---|---|
| **Publishable key** (ou `anon` / `public` dans l'onglet « Legacy API Keys ») | Dans l'app, `mobile/.env.local` (déjà fait) | Sans risque : la sécurité repose sur la RLS |
| **Secret key** (ou **`service_role`** dans « Legacy API Keys ») | Uniquement sur un serveur (fonctions Supabase, webhook RevenueCat) | **JAMAIS** |

🔴 **Ne partage jamais la clé `service_role` / secret** : ni dans l'app, ni sur GitHub (le dépôt est public),
ni dans un message, ni dans une capture d'écran, ni à un assistant IA. Elle contourne **toute** la sécurité :
avec elle, n'importe qui peut lire tous les comptes et s'offrir du Pro à vie.
Si elle fuit : **Project Settings** → **API Keys** → révoque/régénère-la immédiatement.

---

## Étape 6 : vérifier que tout marche

### A. Lancer les tests automatiques (2 minutes)

1. **SQL Editor** → **+ New query**.
2. Colle tout le contenu de `supabase/tests/0001_initial.test.sql`, puis **Run** (et **Run this query** si Supabase demande confirmation).
3. Lecture du résultat :
   - **« Success. No rows returned »** : tous les tests sont passés.
   - Une ligne **`ERROR: T… : …`** : le test indiqué a échoué ; copie le message entier et transmets-le.

Le script crée 7 comptes fictifs (`…@test.skalzy`), vérifie la sécurité, le parrainage et la suppression de compte,
puis **annule tout** à la fin (`rollback`) : rien ne reste dans ta base.

### B. Vérifications rapides à la main (SQL Editor)

La RLS est-elle activée partout ? (la colonne `rls_activee` doit être `true` sur les 10 lignes)

```sql
select tablename, rowsecurity as rls_activee
from pg_tables
where schemaname = 'public'
order by tablename;
```

Les règles de sécurité sont-elles en place ? (12 lignes attendues)

```sql
select tablename, policyname, cmd
from pg_policies
where schemaname = 'public'
order by tablename, policyname;
```

### C. Un vrai compte de test

1. **Authentication** → **Users** → **Add user** → **Create new user**.
2. Saisis un email de test et un mot de passe, coche **Auto Confirm User**, puis **Create user**.
3. Barre latérale : **Table Editor** → table **`profiles`** : une ligne est apparue, avec un `referral_code` de 6 caractères.
   La table **`user_stats`** a aussi sa ligne (5 vies, 0 XP).
4. Pour le supprimer : **Authentication** → **Users** → menu **⋯** de la ligne → **Delete user**.
   Son profil et sa progression disparaissent avec lui.

### D. Le conseiller sécurité

Barre latérale : **Advisors** → **Security Advisor** → **Rerun linter**. Il ne doit signaler **aucune erreur**
(niveau « Error ») sur les tables Skalzy.

---

## Pour les développeurs

### Choix de modélisation : tables normalisées (et pas un gros JSON)

La progression aurait pu tenir dans une seule ligne JSONB versionnée (la copie du store local).
On a choisi **des tables normalisées**, une ligne par élément, pour quatre raisons :

1. **Synchronisation hors ligne et multi-appareils sans écrasement.** Avec un JSON unique, le dernier appareil
   qui écrit gagne : une leçon terminée sur l'iPad hors ligne peut effacer celle de l'iPhone. Ici, chaque leçon,
   quiz ou jeu est un `upsert` indépendant, et des triggers gardent toujours la 1re date et le meilleur score
   (`lesson_completions_keep_best`, etc.), quel que soit l'ordre d'arrivée.
2. **Sécurité fine.** Les droits sensibles (`pro_until`, `energy_until`, vies achetées) sont des colonnes protégées
   par des privilèges par colonne et des triggers. Dans un JSON modifiable par le client, il faudrait tout revalider à chaque écriture.
3. **Fonctionnalités à venir.** Ligues, classement entre amis, écran stats, révisions intelligentes : de simples
   requêtes SQL indexées au lieu de fouiller des JSON.
4. **Évolution du schéma** par migrations SQL, plutôt qu'un numéro de version à migrer dans l'app.

Contrepartie : l'app envoie plusieurs petites écritures au lieu d'une. C'est négligeable (quelques lignes par leçon)
et ça se regroupe facilement (un `upsert` de plusieurs lignes par table).

### Correspondance avec `mobile/src/store/progressStore.ts`

| Store local | Supabase |
|---|---|
| `completedLessons[id]` (`completedAt`, `bestMistakes`) | `lesson_completions` |
| `startedModules[]` | `module_starts` (ordre = `started_at`) |
| `passedQuizzes[moduleId]` | `quiz_results` (une ligne = un badge) |
| `completedGames[id]` | `game_completions` |
| `xp`, `streak`, `lastModuleId` | `user_stats.xp`, `streak_count`, `streak_last_day`, `last_module_id` |
| `xpByDay` | `daily_xp` |
| `hearts.count`, `hearts.updatedAt` | `user_stats.lives` (0 à 5, recharge) **+** `user_stats.extra_lives` (packs), `lives_updated_at` |
| `reviewLog` | `user_stats.review_day`, `review_count` (0 à 3) |
| `missedExercises` | `missed_exercises` |
| `energyUntil` | `profiles.energy_until` (lecture seule pour l'app) |
| `proUntil` (entitlementsStore) | `profiles.pro_until` (lecture seule pour l'app) |
| thème, objectif, minutes (settingsStore) | `profiles.theme`, `goal`, `daily_minutes` |

Les dates en millisecondes de l'app deviennent des `timestamptz`. Vies affichées = `lives + extra_lives` ;
l'app consomme d'abord les vies achetées (elle peut faire **baisser** `extra_lives`, jamais l'augmenter).

### Ce que le client peut écrire

- `profiles` : seulement `pseudo`, `theme`, `goal`, `daily_minutes`.
- `user_stats` : tout sauf augmenter `extra_lives`.
- Tables de progression : lecture/écriture/suppression de ses propres lignes.
- `referrals`, `purchases_ledger` : lecture seule de ses lignes. Écriture via `redeem_referral` ou le serveur (service_role).

### Lancer les tests en local (Docker)

```bash
docker run -d --rm --name skalzy-pg -e POSTGRES_PASSWORD=test postgres:17
# attendre quelques secondes, puis :
cd supabase
for f in tests/_auth_stub.sql migrations/0001_initial.sql tests/0001_initial.test.sql; do
  docker exec -i skalzy-pg psql -U postgres -v ON_ERROR_STOP=1 -q < "$f" || break
done
docker stop skalzy-pg
```

La dernière ligne doit afficher `NOTICE:  TOUS LES TESTS SONT PASSÉS`.

### Reste à faire côté serveur

- ~~Webhook RevenueCat~~ : fait dans la migration 0002 + `supabase/functions/revenuecat-webhook`. Les packs créditent
  `extra_lives` / `energy_until` ; l'abonnement Pro est seulement inscrit au registre (`pro_until` reste réservé
  aux jours offerts, voir plus bas).
- **Limite de 3 modules** : stockée (`module_starts`) mais vérifiée seulement par l'app, car l'abonnement Pro
  n'est pas encore connu du serveur. À durcir une fois le webhook en place.
- XP, série et vies naturelles restent décidés par l'app : à revalider côté serveur avant les ligues.

---

## Migration 0002 : gemmes, ligues, amis, achats

Compte environ 45 minutes. Il faut que la migration 0001 soit déjà installée (c'est le cas).
Tu auras besoin du dashboard Supabase, du Terminal (via les commandes `!` dans Claude Code),
de ton compte Apple Developer et du dashboard RevenueCat.

### Étape A : installer la migration (SQL Editor)

1. **SQL Editor** → **+ New query**.
2. Ouvre `supabase/migrations/0002_gamification_social.sql`, sélectionne tout (⌘A), copie (⌘C), colle (⌘V).
3. **Run**, puis **Run this query** si Supabase affiche « Potential issue detected ».
4. Résultat attendu : **« Success. No rows returned »**. Renomme le snippet « 0002 gamification ».

Comme la 0001, tu peux la relancer sans danger : elle n'efface aucune donnée.
Le barème (gemmes gagnées, prix de la boutique, plafonds) est dans la table **`game_config`** (Table Editor) :
tu peux y changer une valeur à la main, une nouvelle exécution du script ne l'écrasera pas.

**Vérifier :** colle `supabase/tests/0002_gamification_social.test.sql` dans une nouvelle requête → **Run**.
« Success. No rows returned » = tout est bon ; une ligne `ERROR: T… : …` = copie le message et transmets-le.
Comme le premier, ce test annule tout à la fin. ⚠️ Lance-le **avant l'ouverture des ligues** : une fois que de vrais
joueurs sont dans des ligues, les tests T5/T6 (qui comptent les groupes) échoueraient sans que ce soit un bug.

### Étape B : activer pg_cron (clôture automatique des ligues le lundi)

Les ligues se terminent le lundi à 00 h 00 (heure de Paris). Sans pg_cron, rien n'est cassé : la semaine se clôt
toute seule au premier joueur qui ouvre l'écran Ligues ou gagne de l'XP. pg_cron rend juste la clôture ponctuelle.

1. Barre latérale : **Integrations** → **Cron** → **Enable pg_cron**
   (ou **Database** → **Extensions**, cherche `pg_cron`, active l'interrupteur).
2. **SQL Editor** : relance le script `0002_gamification_social.sql` (étape A). Il voit que pg_cron est actif et
   planifie la tâche `skalzy-rollover-ligues` (dimanche 23 h 05 UTC = lundi 00 h 05 à Paris l'hiver, 01 h 05 l'été).
3. Vérifier : **Integrations** → **Cron** → onglet **Jobs** : la tâche `skalzy-rollover-ligues` apparaît.
   Ou en SQL : `select jobname, schedule, command from cron.job;`

### Étape C : la clé Apple `.p8` (révocation Sign in with Apple)

Apple exige qu'à la suppression d'un compte créé avec Sign in with Apple, Skalzy **révoque** le lien avec l'Identifiant Apple.

1. https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Keys** → bouton **+**.
2. **Key Name** : `Skalzy Sign in with Apple`. Coche **Sign in with Apple** → **Configure** → choisis l'App ID
   **`app.skalzy.ios`** → **Save** → **Continue** → **Register**.
3. **Download** : tu obtiens `AuthKey_XXXXXXXXXX.p8`. ⚠️ Téléchargeable **une seule fois** : range-le dans ton
   gestionnaire de mots de passe. Note le **Key ID** (10 caractères, affiché sur la page).
4. Ton **Team ID** est en haut à droite du site Apple Developer (ou **Membership details**).

### Étape D : installer la CLI Supabase et relier le projet

Dans Claude Code, tape ces lignes une par une (le `!` exécute la commande dans ton Terminal) :

```
! brew install supabase/tap/supabase
! supabase login
! cd ~/Documents/Projets/elearning && supabase link --project-ref kkxafwuxslvpxiekmnxy
```

`supabase login` ouvre le navigateur pour te connecter. `link` peut demander le mot de passe de la base :
c'est celui choisi à la création du projet (**Project Settings** → **Database** pour le réinitialiser).

### Étape E : définir les secrets (dans le dashboard, pas dans le chat)

🔴 Les commandes `!` et leur texte apparaissent dans la conversation : **ne tape jamais un secret dans une commande `!`**.
Saisis-les dans le dashboard :

1. Barre latérale : **Edge Functions** → **Secrets** (ou **Project Settings** → **Edge Functions**).
2. Ajoute ces 5 secrets (**Add new secret**, un par ligne, puis **Save**) :

| Nom | Valeur |
|---|---|
| `REVENUECAT_WEBHOOK_SECRET` | Un mot de passe long et aléatoire que tu inventes (ton gestionnaire de mots de passe peut en générer un de 40 caractères). Garde-le : tu le colleras dans RevenueCat. |
| `APPLE_TEAM_ID` | Ton Team ID (étape C) |
| `APPLE_KEY_ID` | Le Key ID de la clé `.p8` |
| `APPLE_PRIVATE_KEY` | Le **contenu complet** du fichier `.p8` (ouvre-le avec TextEdit), lignes `-----BEGIN PRIVATE KEY-----` et `-----END PRIVATE KEY-----` comprises |
| `APPLE_CLIENT_ID` | `app.skalzy.ios` |

`SUPABASE_URL`, `SUPABASE_ANON_KEY` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement aux fonctions : ne les ajoute pas.

### Étape F : déployer les deux fonctions

```
! cd ~/Documents/Projets/elearning && supabase functions deploy revenuecat-webhook --no-verify-jwt
! cd ~/Documents/Projets/elearning && supabase functions deploy delete-account
```

- `--no-verify-jwt` uniquement pour le webhook : RevenueCat n'a pas de session Supabase, la fonction vérifie
  à la place le secret `REVENUECAT_WEBHOOK_SECRET`. `delete-account`, elle, exige un utilisateur connecté.
- Si la CLI réclame Docker : lance Docker Desktop, ou ajoute `--use-api` à la fin de la commande.
- Vérifier : **Edge Functions** dans le dashboard : les deux fonctions sont listées. L'adresse du webhook est
  `https://kkxafwuxslvpxiekmnxy.supabase.co/functions/v1/revenuecat-webhook`.

### Étape G : brancher le webhook dans RevenueCat

1. https://app.revenuecat.com → ton projet Skalzy → **Integrations** (ou **Project settings** → **Integrations**) → **Webhooks**
   → **+ Add new webhook** (ou **Add new configuration**).
2. **Name** : `Supabase`.
3. **Webhook URL** : `https://kkxafwuxslvpxiekmnxy.supabase.co/functions/v1/revenuecat-webhook`
4. **Authorization header value** : `Bearer ` suivi de ton secret (exemple : `Bearer 7Hq…`, un espace après `Bearer`).
5. **Environment** : Production **et** Sandbox (pour tester avec TestFlight). **Events** : tous. **App** : Skalzy (iOS).
6. **Save**, puis **Send test event** : RevenueCat doit afficher une réponse **200** (la fonction répond `ignore`
   pour l'événement de test, c'est normal).
7. Après un vrai achat de test d'un pack : **Table Editor** → `purchases_ledger` : une ligne apparaît, avec
   `applied_at` rempli et l'effet (`extra_lives`, `energy_until`, ou `gems` après la migration 0003).

Une réponse **401** dans RevenueCat = le secret ne correspond pas (vérifie l'espace après `Bearer`).
Une réponse **500** = regarde **Edge Functions** → `revenuecat-webhook` → **Logs**. RevenueCat réessaie tout seul ;
une même transaction n'est jamais créditée deux fois.

### Pourquoi l'abonnement Pro ne remplit pas `pro_until`

`pro_until` sert aux **jours offerts** (parrainage). L'abonnement, lui, reste lu dans RevenueCat par l'app
(`CustomerInfo`), qui gère essais, renouvellements, remboursements et restaurations. Recopier sa date dans `pro_until`
mélangerait les deux : un remboursement ou un changement de formule obligerait à « défaire » une date qui contient aussi
des jours de parrainage. Les événements d'abonnement sont quand même inscrits dans `purchases_ledger` (avec la date
d'expiration dans `effect.expires_at`), ce qui permettra plus tard d'ajouter une colonne dédiée si le serveur doit
connaître le Pro (par exemple pour imposer la limite de 3 modules).

### Révocation Apple : la limite et ce que fait l'app

Apple ne révoque qu'avec un **refresh token** (ou un access token) obtenu en échangeant un **authorization code**.
Ce code est fourni par la feuille Apple, il est valable **5 minutes** et utilisable **une seule fois** :
celui reçu à la connexion, des semaines plus tôt, ne sert plus le jour de la suppression.

Ce que doit faire l'app sur l'écran « Supprimer mon compte », pour un compte Apple :

1. Rouvrir la feuille Apple pour obtenir un code frais :
   `const { authorizationCode } = await AppleAuthentication.signInAsync({ requestedScopes: [] });`
2. L'envoyer tout de suite : `supabase.functions.invoke("delete-account", { body: { authorization_code: authorizationCode } })`.
3. La fonction échange le code, révoque le jeton chez Apple (`/auth/revoke`, client secret JWT signé par la clé `.p8`),
   puis supprime le compte (`admin.deleteUser`). Réponse `{"status":"ok","apple":{"revoked":true}}`.

Sans code :
- la fonction répond **428** `code_apple_requis` : l'app relance la feuille Apple ;
- si l'utilisateur annule la feuille Apple, l'app renvoie `{ "force": true }` : le compte est supprimé quand même
  (`"revoked": false`) et l'app lui indique de retirer Skalzy dans **Réglages → [son nom] → Connexion et sécurité →
  Se connecter avec Apple** ;
- si la fonction est injoignable (réseau, erreur 500) : repli sur la RPC **`delete_my_account()`** de la 0001,
  qui supprime les données sans révoquer.

Alternative possible plus tard : envoyer l'authorization code dès la connexion à une fonction qui l'échange et garde
le refresh token chiffré côté serveur. Plus de code à maintenir, et un jeton Apple à protéger : non retenu pour l'instant.

### Tester en local (Docker)

```bash
docker run -d --rm --name skalzy-pg -e POSTGRES_PASSWORD=test postgres:17
cd supabase
# 0001 → 0005, puis 0002 → 0005 rejouées (vérifie qu'elles sont rejouables), puis les tests.
for f in tests/_auth_stub.sql migrations/0001_initial.sql migrations/0002_gamification_social.sql \
         migrations/0003_gem_packs_skins.sql migrations/0004_anonymous_purchases.sql migrations/0005_claim_purchases.sql \
         migrations/0002_gamification_social.sql migrations/0003_gem_packs_skins.sql migrations/0004_anonymous_purchases.sql \
         migrations/0005_claim_purchases.sql \
         tests/0001_initial.test.sql tests/0002_gamification_social.test.sql tests/0003_gem_packs_skins.test.sql \
         tests/0004_anonymous_purchases.test.sql tests/0005_claim_purchases.test.sql; do
  docker exec -i skalzy-pg psql -U postgres -v ON_ERROR_STOP=1 -q < "$f" || break
done
docker stop skalzy-pg
cd .. && node --test supabase/functions/_tests/edge-logic.test.ts supabase/functions/_tests/claim-purchases.test.ts   # règles des Edge Functions (Node ≥ 22.18)
```

Dernières lignes attendues : `NOTICE:  TOUS LES TESTS 0002 SONT PASSÉS`, `NOTICE:  TOUS LES TESTS 0003 SONT PASSÉS`,
`NOTICE:  TOUS LES TESTS 0004 SONT PASSÉS`, `NOTICE:  TOUS LES TESTS 0005 SONT PASSÉS`, puis `ℹ fail 0`.

---

## Migration 0003 : packs de gemmes et nouvelles tenues

Compte environ 10 minutes. Il faut que les migrations 0001 et 0002 soient déjà installées.

Ce qu'elle change :
- le webhook RevenueCat **crédite les gemmes** des packs `app.skalzy.ios.gems500` / `gems1500` / `gems4000`
  (500, 1 500, 4 000) et les **retire en cas de remboursement**, sans jamais passer sous 0 ;
- **12 nouvelles tenues** de Puffy achetables avec `spend_gems('outfit:<id>')` : `courier`, `headset`, `hardhat`,
  `suit`, `summer`, `party`, `witch`, `santa`, `hero`, `astronaut`, `boss`, `diamond-crown` (prix dans `game_config`) ;
- les gemmes achetées ne comptent pas dans le plafond quotidien des gemmes gagnées (`cap.daily_gems`).

1. **SQL Editor** → **+ New query** → colle tout `supabase/migrations/0003_gem_packs_skins.sql` → **Run**.
   Résultat attendu : **« Success. No rows returned »**. Renomme le snippet « 0003 gemmes ».
2. **Vérifier :** colle `supabase/tests/0003_gem_packs_skins.test.sql` → **Run** → « Success. No rows returned ».
3. Redéploie le webhook (le code connaît maintenant les packs de gemmes) :
   ```
   ! cd ~/Documents/Projets/elearning && supabase functions deploy revenuecat-webhook --no-verify-jwt
   ```

Rejouable sans danger. ⚠️ Si tu relances un jour la 0002, relance la 0003 puis la 0004 juste après : la 0002 remettrait
l'ancienne version de `apply_revenuecat_event`, qui ignore les gemmes.

---

## Migration 0004 : achats faits en invité

Compte environ 5 minutes. **Ordre d'installation : 0001 → 0002 → 0003 → 0004** (la 0004 a besoin des trois autres).

Le problème réglé : un invité (sans compte) achète un pack. RevenueCat le connaît sous un identifiant
`$RCAnonymousID:…`, qui n'est pas un compte Supabase : le webhook gardait l'achat au registre sans le livrer. Quand
l'invité crée ensuite un compte ou se connecte, l'app repart du solde du serveur (anti-triche) : il perdait des gemmes
payées. Apple exige qu'un achat consommable soit livré.

Ce qu'elle change :
- un achat d'un identifiant anonyme est gardé **en attente** dans `purchases_ledger` (`user_id` et `applied_at` vides,
  identifiants RevenueCat dans la nouvelle colonne `rc_ids`) ;
- quand l'app se connecte, elle appelle `Purchases.logIn(<id Supabase>)`. RevenueCat relie alors l'identifiant anonyme
  au compte : événement **`TRANSFER`** (nouvelle RPC `apply_revenuecat_transfer`) ou alias dans un événement suivant.
  Les achats en attente sont alors livrés **une seule fois** au compte (gemmes, vies, vies illimitées) ;
- le lien appris est gardé dans la nouvelle table `revenuecat_aliases` (serveur seulement) : un webhook d'achat qui
  arrive en retard, après la connexion, est livré directement au bon compte ;
- remboursement : retiré du compte s'il avait été livré, sinon l'achat est simplement annulé.

L'app relit le solde du serveur 5 s et 20 s après la connexion pour afficher les gemmes livrées.

1. **SQL Editor** → **+ New query** → colle tout `supabase/migrations/0004_anonymous_purchases.sql` → **Run**.
   Résultat attendu : **« Success. No rows returned »**. Renomme le snippet « 0004 achats invité ».
2. **Vérifier :** colle `supabase/tests/0004_anonymous_purchases.test.sql` → **Run** → « Success. No rows returned ».
3. Redéploie le webhook (il sait maintenant traiter `TRANSFER`) :
   ```
   ! cd ~/Documents/Projets/elearning && supabase functions deploy revenuecat-webhook --no-verify-jwt
   ```
4. RevenueCat → **Integrations** → **Webhooks** → `Supabase` : **Events** doit rester sur **tous** (`TRANSFER` compris).
5. Test sandbox (TestFlight) : achète un pack de gemmes **sans compte**, puis crée un compte. Dans **Table Editor** →
   `purchases_ledger`, la ligne de l'achat passe de `user_id` vide à ton id avec `applied_at` rempli ; les gemmes
   apparaissent dans l'app en moins de 20 secondes.

Rejouable sans danger. ⚠️ Si tu relances la 0002 ou la 0003, relance la 0004 juste après.

---

## Migration 0005 : réclamer les achats faits en invité

Compte environ 10 minutes. **Ordre d'installation : 0001 → 0002 → 0003 → 0004 → 0005.**

Le problème réglé : un invité achète des gemmes ou des vies, puis crée un **compte neuf**. L'app appelle
`Purchases.logIn(<id Supabase>)` et RevenueCat relie les deux identifiants **sans envoyer de webhook** : l'achat restait
« en attente » (migration 0004) et n'était jamais livré.

Ce qu'elle change :
- juste après la connexion, l'app appelle la nouvelle Edge Function **`claim-purchases`** avec son jeton de connexion ;
- la fonction lit ton id dans ce jeton (jamais dans le message de l'app), demande à RevenueCat, avec une **clé secrète**
  gardée côté serveur, la liste des achats de ce compte, et livre **une seule fois** ceux qui sont encore en attente
  (nouvelle RPC `claim_revenuecat_purchases`, réservée au serveur) ;
- l'app ne peut jamais réclamer l'achat de quelqu'un d'autre : seules les transactions que RevenueCat rattache à ce
  compte sont livrables, et une transaction déjà livrée ne l'est jamais une deuxième fois.

### Étape A : installer la migration (SQL Editor)

1. **SQL Editor** → **+ New query** → colle tout `supabase/migrations/0005_claim_purchases.sql` → **Run**.
   Résultat attendu : **« Success. No rows returned »**. Renomme le snippet « 0005 réclamer achats ».
2. **Vérifier :** colle `supabase/tests/0005_claim_purchases.test.sql` → **Run** → « Success. No rows returned ».

### Étape B : créer la clé secrète RevenueCat

> ⚠️ **Cette clé est secrète.** Elle donne accès aux achats de tous tes clients. Ne l'envoie **jamais** à personne
> (ni par message, ni dans un chat, ni à un assistant), ne la mets **jamais** dans l'app (`.env.local`,
> `EXPO_PUBLIC_…`) ni sur GitHub. Elle ne va qu'à un seul endroit : les secrets Supabase (étape C).
> Si elle fuit : RevenueCat → **API keys** → supprime-la, crée-en une autre et refais l'étape C.

1. https://app.revenuecat.com → ton projet **Skalzy** → **Project settings** → **API keys**.
2. Section **Secret API keys** → **+ New secret API key**.
3. **Name** : `Supabase claim-purchases`. **API version** : **V1** (la fonction appelle
   `GET https://api.revenuecat.com/v1/subscribers/{id}`).
4. Si des **permissions** sont proposées, mets **Customer information** (« customers ») en **Read only** et laisse le
   reste sur **No access**. → **Generate**.
5. Copie la clé (elle commence par `sk_`) **uniquement** pour l'étape suivante. Ne la colle nulle part ailleurs.

### Étape C : déclarer la clé dans Supabase

Dans le Terminal (la CLI est installée et reliée depuis la [migration 0002, étape D](#étape-d--installer-la-cli-supabase-et-relier-le-projet)) :

```
supabase secrets set REVENUECAT_SECRET_API_KEY=sk_colle_ta_clé_ici
```

Ou, sans Terminal : dashboard Supabase → **Edge Functions** → **Secrets** → **Add new secret** :
nom `REVENUECAT_SECRET_API_KEY`, valeur = la clé. Vérifie avec `supabase secrets list` : le nom apparaît, la valeur
est masquée (normal).

### Étape D : déployer la fonction

```
! cd ~/Documents/Projets/elearning && supabase functions deploy claim-purchases
```

**Sans** `--no-verify-jwt` : cette fonction exige le jeton de connexion de l'utilisateur. Si la CLI réclame Docker,
ajoute `--use-api` à la fin de la commande.

Réponses de la fonction : **200** `{"delivered": n}` · **401** pas connecté · **503** clé RevenueCat absente (refais
l'étape C) · **502** RevenueCat injoignable (l'app réessaiera à la prochaine connexion ; le webhook reste le filet).
En cas de souci : **Edge Functions** → `claim-purchases` → **Logs** (la clé n'y apparaît jamais).

### Étape E : test sandbox (TestFlight)

Achète un pack de gemmes **sans compte**, puis crée un **compte neuf**. Dans **Table Editor** → `purchases_ledger`, la
ligne de l'achat passe de `user_id` vide à ton id avec `applied_at` rempli, et les gemmes apparaissent dans l'app
quelques secondes après la création du compte.

Rejouable sans danger, y compris après une 0002, 0003 ou 0004 relancée.

---

## RPC disponibles pour le développeur mobile

Toutes s'appellent avec `supabase.rpc(nom, { paramètres })` par un utilisateur connecté et renvoient du JSON.
Elles échouent avec une erreur `28000` si personne n'est connecté.

### Gemmes et boutique

| RPC | Paramètres | Réponse |
|---|---|---|
| `claim_gems` | `source`, `ref` (voir ci-dessous) | `{status, amount, gems}` ; `status` : `ok`, `deja_reclame`, `plafond`, `non_merite`, `ref_invalide`, `hors_delai`, `source_inconnue` |
| `spend_gems` | `item` : `streak_freeze`, `hearts_refill`, `streak_repair`, `outfit:<id>` (16 tenues : `glasses`, `cap`, `scarf`, `crown` + les 12 de la migration 0003) | `{status, price, gems, streak_freezes, lives, outfit}` ; `status` : `ok`, `insuffisant`, `max`, `deja_possede`, `pro`, `inconnu` |

Sources et références de `claim_gems` (montants dans `game_config`) :

| `source` | `ref` | Condition côté serveur | Montant |
|---|---|---|---|
| `lesson` | `<lessonId>` (1re fois) ou `<lessonId>@<uuid de tentative>` (leçon rejouée) | ligne dans `lesson_completions` (à synchroniser **avant**) | 5 |
| `perfect_lesson` | idem | `best_mistakes = 0` | 5 |
| `game` | `<gameId>` ou `<gameId>@<uuid>` | ligne dans `game_completions` | 5 |
| `quiz_first` | `<moduleId>` | ligne dans `quiz_results` ; une fois par module | 20 |
| `quest` | `AAAA-MM-JJ:<questId>` (ex. `2026-12-03:xp-30`) | date d'hier à demain, 3 quêtes par date | 10 à 20 selon la quête |
| `chest` | `AAAA-MM-JJ` | les 3 quêtes de la date réclamées | 20 (fixe côté serveur) |
| `trophy` | `<trophyId>:<palier 1-4>` (ex. `streak:2`) | trophée et palier existants ; enregistre `user_trophies` | 10 / 25 / 50 / 100 |

- Idempotence : même `(source, ref)` = `deja_reclame`, sans rien créditer. Génère l'uuid de tentative **une fois**
  et garde-le dans la file hors ligne : un renvoi après coupure réseau ne crédite pas deux fois.
- Plafonds par jour (heure de Paris) : 800 💎 au total ; 40 leçons, 40 bonus sans faute, 30 mini-jeux, 10 quiz,
  3 quêtes, 1 coffre, 15 trophées. Au-delà : `plafond`, rien n'est crédité.
- Le solde fait foi côté serveur : afficher `gems` renvoyé par la RPC (ou `user_stats.gems`).

Ce que le client peut écrire lui-même : `user_stats.streak_freezes` **à la baisse** (gel consommé),
`user_stats.equipped_outfit` (une tenue achetée, ou `null`), `daily_quests.progress` (fusionné par maximum).
Jamais `gems`, ni `rewarded` / `chest_opened` des quêtes, ni `user_outfits`, `user_trophies`.

### Ligues

| RPC | Réponse |
|---|---|
| `get_my_league()` | `{status: "ok" \| "hors_ligue", tier (1-7), tier_name, week_start, ends_at, promotion_count, relegation_count, my_rank, last_result, members: [{rank, user_id, pseudo, xp, theme, outfit, is_me, zone}]}` |

- Paliers : Bronze, Argent, Or, Saphir, Rubis, Émeraude, Diamant. Groupes de 30 au plus. Semaine du lundi 00 h 00 (Paris).
- On rejoint un groupe au **premier XP de la semaine** : les XP viennent de `daily_xp` (déjà synchronisée par l'app),
  recopiés par le serveur pour hier, aujourd'hui et demain seulement, jamais en baisse, 1 000 XP par jour au plus.
  Avant ça : `hors_ligue` (afficher « Termine une leçon pour rejoindre la ligue »).
- `zone` : `promotion` (7 premiers, sauf en Diamant), `relegation` (5 derniers, sauf en Bronze), `stable`.
- `last_result` : `{week_start, rank, xp, tier, new_tier, new_tier_name, outcome: "promu" | "maintenu" | "relegue"}`
  pour afficher l'écran de fin de semaine.
- `rollover_leagues()` n'est **pas** appelable par l'app (serveur / pg_cron uniquement).

### Amis

| RPC | Paramètres | Réponse |
|---|---|---|
| `search_profiles` | `query` : début d'un pseudo (2 caractères min.) ou code ami de 6 caractères (= code de parrainage) | liste de profils publics + `friendship` : `ami`, `demande_envoyee`, `demande_recue` ou `null` |
| `send_friend_request` | `target` (uuid) | `envoyee`, `acceptee` (il vous avait déjà demandé), `deja_amis`, `deja_demandee`, `bloque`, `introuvable`, `soi_meme`, `trop_de_demandes` |
| `respond_friend_request` | `requester` (uuid), `accept` (booléen) | `acceptee`, `refusee`, `introuvable` |
| `remove_friend` | `other` (uuid) | `ok`, `introuvable` (retire un ami ou annule une demande) |
| `block_user` / `unblock_user` | `other` (uuid) | `ok`, `introuvable` |
| `get_friend_requests()` | | `{incoming: [...], outgoing: [...]}` (profils publics + `requested_at`) |
| `get_friends_feed()` | | liste triée par XP de la semaine, moi compris (`is_me`) : profil public + `last_active_at`, `last_xp_day` |
| `get_public_profile` | `target` (uuid) | profil public, ou `null` si bloqué |

Profil public = `user_id`, `pseudo`, `theme`, `outfit`, `streak`, `streak_last_day`, `xp`, `weekly_xp`.
Jamais l'email ni le code de parrainage. Bloquer retire l'amitié et rend les deux comptes invisibles l'un pour l'autre.

### Edge Functions

| Fonction | Appel | Rôle |
|---|---|---|
| `delete-account` | `supabase.functions.invoke("delete-account", { body: { authorization_code } })` | Supprime le compte ; révoque Apple si code fourni (voir plus haut). Repli : RPC `delete_my_account()`. |
| `claim-purchases` | `supabase.functions.invoke("claim-purchases")`, juste après le `logIn` RevenueCat d'un invité qui passe à un compte | Demande à RevenueCat (clé secrète) les achats de ce compte et livre une seule fois ceux faits en invité encore en attente (migration 0005). Réponse `{"delivered": n}` ; l'app relit alors le solde. Erreurs silencieuses côté app. |
| `revenuecat-webhook` | appelée par RevenueCat uniquement | Inscrit les achats et crédite vies, vies illimitées et gemmes (gemmes : migration 0003 ; achats faits en invité livrés au compte via `TRANSFER` ou alias : migration 0004). L'app relit ensuite `user_stats.extra_lives`, `user_stats.gems` et `profiles.energy_until`. |
