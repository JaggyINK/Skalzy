# Mettre en place Supabase pour Skalzy

Guide pas à pas. Compte environ 30 minutes. Tu n'as besoin que de ton navigateur, du dashboard Supabase
(https://supabase.com/dashboard) et, pour l'étape Apple, de ton compte Apple Developer.

Fichiers concernés :

| Fichier | Rôle |
|---|---|
| `supabase/migrations/0001_initial.sql` | Crée les tables, la sécurité (RLS) et les fonctions. **C'est lui que tu colles dans Supabase.** |
| `supabase/tests/0001_initial.test.sql` | Vérifie que tout marche. Ne laisse aucune donnée derrière lui. |
| `supabase/tests/_auth_stub.sql` | Uniquement pour les tests sur un ordinateur. **Ne jamais l'exécuter sur Supabase.** |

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
| `profiles` | Un profil par compte : pseudo, thème, objectif, code de parrainage (6 caractères), parrain, fin du Pro offert, fin de l'énergie |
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

- **Webhook RevenueCat** (fonction Supabase avec la clé secrète) : écrire dans `purchases_ledger` (l'unicité de
  `transaction_id` empêche de créditer deux fois), puis appliquer l'effet : `extra_lives`, `energy_until`,
  et `pro_until` pour l'abonnement.
- **Limite de 3 modules** : stockée (`module_starts`) mais vérifiée seulement par l'app, car l'abonnement Pro
  n'est pas encore connu du serveur. À durcir une fois le webhook en place.
- XP, série et vies naturelles restent décidés par l'app : à revalider côté serveur avant les ligues.
