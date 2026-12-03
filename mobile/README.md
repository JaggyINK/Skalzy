# Skalzy — app iOS (Expo)

MVP de l'app Skalzy : Expo SDK 58, TypeScript strict, expo-router, **iOS uniquement** (`app.skalzy.ios`).

## Lancer l'app

```bash
cd mobile
npm install            # synchronise aussi le contenu (postinstall)
npm run ios            # = expo run:ios : build natif + simulateur (Xcode requis)
# ensuite, pour le rechargement à chaud :
npm start
```

Simulateur précis : `npx expo run:ios --device "iPhone 18 Pro"`.
Expo Go ne suffit pas pour tout (expo-symbols, Reanimated 4) : utilise un build de dev (`expo run:ios` ou `eas build --profile development`).

## Contenu et mascotte

Le contenu **n'est pas dupliqué à la main**. Source de vérité : `../content/` et `../assets/mascot/` (lecture seule).

```bash
npm run sync-content
```

`scripts/sync-content.mjs` :
- copie `content/curriculum.json` et `content/modules/*.json` dans `src/content/` et génère `src/content/index.ts` (imports typés, types dans `src/types/content.ts`) ;
- copie `assets/mascot/puffy-<theme>.png` et les poses `assets/mascot/poses/puffy-<theme>-<pose>.png` dans `assets/mascot/`, redimensionnées en 512² (`sips`, macOS), et génère `src/mascot/poses.generated.ts`.

`getPuffy(theme, pose)` (`src/mascot/getPuffy.ts`) utilise la pose si elle existe, sinon l'image de base.
Le script tourne automatiquement en `postinstall`, `prestart` et `preios`. Les fichiers générés sont dans `.gitignore`.

## Vérifications

```bash
npm run typecheck      # tsc --noEmit
npm test               # jest-expo : correction des 7 types, session, série/cœurs, motivation, markdown, tout le contenu,
                       # contrastes des 8 palettes, sons, accessibilité des composants partagés
npx expo lint
npx expo export --platform ios
npx expo-doctor
```

## Organisation

```
src/app/                 routes expo-router (onboarding, (tabs)/learn, (tabs)/profile, module/[id],
                         lesson/[moduleId]/[lessonId] — "quiz" pour le quiz final —, lesson-complete)
src/features/lesson/     lecteur de leçon
  engine/                logique pure : grading.ts (correction), shuffle.ts, session.ts (file d'étapes)
  exercises/             un composant par type d'exercice
src/features/home/       chemin des modules
src/store/               progressStore (progression, AsyncStorage) et settingsStore (thème, onboarding)
src/lib/                 contenu, règles de déblocage, gamification, markdown léger
src/theme/               4 thèmes (menthe, indigo, corail, lime) + tokens
```

### Règles clés
- Choix (mcq, fill_blank, scenario) mélangés à l'affichage ; la bonne réponse est retrouvée **par son texte**.
- `order` : items mélangés, jamais dans le bon ordre.
- `match` : paires comparées **par leur texte** (multiensemble), une valeur de droite peut se répéter.
- `calc` : virgule ou point, espaces de milliers, tolérance du contenu.
- Une erreur coûte une vie ; l'exercice raté revient en fin de leçon (et il est mémorisé pour la révision).
- Quiz final : 70 % de bonnes réponses du premier coup pour obtenir le badge.

### Remplacer le stockage local par Supabase
Tout passe par `src/store/progressStore.ts` (`useProgress` + actions). Remplacer le `storage` AsyncStorage
ou les actions par des appels Supabase ne touche pas aux écrans.

## Phase 2 : menu, recherche, mini-jeux, freemium

- **Accueil** : carte « Continuer », puces des 5 parcours, grille des modules (illustration ou emoji en repli).
  Le chemin façon Duolingo (leçons, mini-jeux, quiz) est dans l'écran module.
- **Explorer** : recherche insensible aux accents et à la casse (titre, description, `topics`, leçons) — `src/lib/search.ts`.
- **Mini-jeux** (`games` de chaque module, absent = ignoré) : `src/features/games/` (moteurs purs dans `engine/`,
  formules du simulateur évaluées sans `eval` par `src/lib/formula.ts`). Démo en dev : `/game/demo/<type>`.
- **Freemium** (`src/lib/freemium.ts`) : 3 modules au choix, consommés au démarrage de leur 1re leçon ; ensuite, paywall.
- **Skalzy Pro** : `src/services/purchases/` (RevenueCat ou mock, voir « Achats »), droits dans `src/store/entitlementsStore.ts`.
  Pro = tous les modules + cœurs illimités.
- **Parrainage** (`src/lib/referral.ts`, `src/services/referrals.ts`, mock) : 1 filleul = 1 jour Pro au parrain ;
  le filleul gagne 3 jours, une fois par compte, jamais avec son propre code. Lien `skalzy.app/r/<code>` → route `r/[code]`.
- **Animations** : entrées en cascade, Puffy (flotte, respire, rebondit), confettis, compteurs animés ;
  tout respecte « Réduire les animations » (`useReduceMotion`).

Captures en dev : `EXPO_PUBLIC_DEV_ROUTE="/paywall" npx expo start` ouvre directement la route voulue.

## Vies (version gratuite)

Règles pures dans `src/lib/gamification.ts` (tests : `src/__tests__/lives.test.ts`), état dans `progressStore`
(`hearts`, `energyUntil`, `reviewLog`, `missedExercises`), écrans dans `src/features/lives/`.
- 5 vies en recharge naturelle, +1 toutes les 4 h (calcul fermé, juste après une longue absence).
- Packs de vies +5 / +15 (le stock peut dépasser 5 ; recharge en pause au-dessus de 5).
- Énergie 24 h / 7 jours : vies illimitées, un rachat s'ajoute à la fin actuelle.
- Révision (`/review`) : 5 exercices déjà vus, ratés en priorité ; 4/5 = +1 vie, 3 par jour, plafond 5, erreurs gratuites.
- Skalzy Pro prioritaire sur tout le reste.
- « Plus de vies » : par-dessus la leçon à 0 vie, ou route `/out-of-hearts` quand on veut en commencer une à 0.
- Produits consommables : `app.skalzy.ios.hearts5`, `.hearts15`, `.energy24h`, `.energy7d` (mock : achat après confirmation, sans débit).

Captures en dev : `EXPO_PUBLIC_DEV_LIVES=empty|energy|pack` force l'état des vies au lancement.

## Comptes et synchronisation (Supabase)

Configuration : `EXPO_PUBLIC_SUPABASE_URL` et `EXPO_PUBLIC_SUPABASE_ANON_KEY` dans `.env.local` (voir `.env.example`).
Sans ces variables, ou si Supabase est injoignable, l'app reste en **mode invité** (stockage local) et fonctionne normalement.
Schéma et réglages du dashboard : `../supabase/migrations/0001_initial.sql` et `../docs/supabase-setup.md`.

- **Client** (`src/services/supabase/client.ts`) : session chiffrée AES-GCM (clé dans le trousseau via `expo-secure-store`,
  données chiffrées par `expo-crypto` dans AsyncStorage, car une session dépasse souvent la limite du trousseau) ;
  rafraîchissement du jeton relancé à chaque retour au premier plan.
- **Connexion** (`src/app/account/*`, `src/services/auth/`) : Sign in with Apple natif (nonce SHA-256), email + mot de passe,
  lien magique, mot de passe oublié. Retour des emails par `skalzy://auth/callback` (route `src/app/auth/callback.tsx`).
- **Sign in with Apple ne marche pas dans Expo Go** (le jeton est émis pour l'app Expo Go, que Supabase refuse) :
  il faut un build de dev (`npx expo run:ios`) ou EAS (`eas build --profile development`). Dans Expo Go, le bouton Apple
  s'affiche aussi en anglais (`CFBundleAllowMixedLocalizations` ne s'applique qu'au build natif).
- **Mode invité** : invitation douce à la fin de la 1re leçon, bannière « Sauvegarde ta progression » (accueil, profil, parrainage).
- **Synchro** (`src/services/sync/`) : `mapping.ts` (store -> lignes SQL), `merge.ts` (fusion à trois voies, sans perte :
  union des leçons/quiz/jeux, XP comptés comme des gains depuis la dernière synchro, série fusionnée),
  `remote.ts` (upserts idempotents), `queue.ts` + `engine.ts` (file d'attente hors ligne, nouvelles tentatives 5 s -> 5 min).
  Déclencheurs : démarrage, retour au premier plan, fin de leçon / quiz / jeu / révision, changement de réglages.
  `pro_until`, `energy_until`, le code de parrainage et les crédits sont **lus** sur le serveur, jamais écrits.
- **Parrainage** : RPC `redeem_referral` quand on est connecté (6 statuts gérés : ok, code_invalide, deja_utilise,
  propre_code, trop_tard, croise) ; en invité ou hors ligne, validation locale provisoire puis revalidation serveur.
- **Profil** : pseudo modifiable (même hors ligne), email, état de la sauvegarde, déconnexion, suppression du compte
  (écran dédié, révocation Apple : voir « Gemmes côté serveur, ligues, amis »).
- Tests : `src/__tests__/sync.test.ts`, `referral-server.test.ts`, `auth.test.ts` (client Supabase simulé : `src/test-utils/fakeSupabase.ts`).

## Achats (RevenueCat)

`src/services/purchases/` : `catalog.ts` (contrat + prix de repli), `revenuecat.ts` (SDK injecté), `mock.ts`, `errors.ts`
(messages en français), `session.ts` (cycle de vie). Clé publique : `EXPO_PUBLIC_REVENUECAT_API_KEY` dans `.env.local` ;
**sans clé, l'app utilise le mock** (aucun débit).
- `configure` avec l'id Supabase si connecté, sinon anonyme ; `logIn` / `logOut` à chaque changement de session.
- Pro = entitlement **`pro`** actif **ou** `pro_until` (jours offerts par le parrainage) pas encore passé (`src/lib/pro.ts`).
- Offres : offering par défaut (packages Annual / Monthly), prix localisés du store ; prix codés en dur en repli.
- Packs : `getProducts` sur `app.skalzy.ios.hearts5`, `.hearts15`, `.energy24h`, `.energy7d`. Crédit local après la
  transaction ; TODO : webhook RevenueCat -> table `purchases_ledger` comme source de vérité.
- Avant chaque achat : case obligatoire de renonciation au droit de rétractation (CGU art. 9, L221-28 13°),
  horodatée en local (`src/store/consentStore.ts`). Liens CGU / Confidentialité / mentions légales : `src/lib/legal.ts`.
- **Expo Go** : le SDK passe en « Preview API Mode » avec la clé `test_` (Test Store) : offering et achat simulé de
  l'abonnement marchent ; `getProducts` et l'achat des packs non (message dédié). Le reste demande un build de dev.
- **Expo Go, abonnement** : l'achat simulé se termine **sans** entitlement `pro` (le Pro ne s'active jamais) : l'app
  affiche « Dans Expo Go, les achats sont simulés : utilise “Outils de test → Activer Pro” ».
- **Production** : remplacer la clé `test_` par la clé iOS `appl_…` (le Test Store est refusé en release).

Captures en dev : `EXPO_PUBLIC_DEV_CHECKOUT=hearts5` (avec `EXPO_PUBLIC_DEV_LIVES=empty` et `EXPO_PUBLIC_DEV_ROUTE=/out-of-hearts`)
ouvre directement la feuille d'achat d'un pack.

## Outils de test

Menu **« Outils de test »** pour tester toute l'app sans achat réel (`src/app/test-tools/`, `src/features/testTools/`).
Accès : section en bas du **Profil**, ou **appui long de 2 s** sur la version de l'app (tout en bas du Profil).

**Visibilité** (`src/lib/testTools.ts`, testée dans `src/__tests__/testTools.test.ts`) :
- toujours en développement (`__DEV__` : Expo Go, build de dev) ;
- dans un build release **seulement** si `EXPO_PUBLIC_TEST_TOOLS=1` au moment du build (valeur exacte `1`) ;
- **jamais** dans un build de production sans cette variable : la section, l'appui long et les écrans disparaissent
  (un lien direct vers `/test-tools` renvoie à l'accueil), et les flags locaux (Pro simulé, modules ouverts) sont ignorés.

| Variable | Valeurs | Effet |
|---|---|---|
| `EXPO_PUBLIC_TEST_TOOLS` | `1` / vide | `1` : Outils de test visibles même hors développement (builds TestFlight internes). |

En local, mets `EXPO_PUBLIC_TEST_TOOLS=1` dans `.env.local` (hors Git). Après un changement de variable, relance
Metro avec `npx expo start --clear` (les `EXPO_PUBLIC_*` sont écrites dans le bundle).

Actions (chacune avec une confirmation et un toast de résultat) :
- **Skalzy Pro (test)** : active / désactive un Pro simulé local ; pastille « Pro (test) » sur la carte Pro du Profil.
  Il s'ajoute au calcul du Pro (`isProAt`, `src/lib/pro.ts`) **uniquement** quand les outils sont disponibles.
- **Vies** : 0 vie (énergie coupée), 5 vies avec recharge terminée, énergie 24 h.
- **Gemmes** : +500, en local seulement (compte en mode serveur : impossible, message affiché).
- **Modules** : tout débloquer gratuitement / remettre la limite à 3 (les 3 premiers modules démarrés restent ouverts).
- **Série** : 7 ou 30 jours (Puffy gonflé), journée manquée (gel consommé s'il en reste, sinon série perdue).
- **Aller directement** : liste des 78 mini-jeux groupés par module, écran de fin de leçon.
- **Notifications** : une notification de chaque type, tout de suite.
- **État technique** : version, build, Supabase configuré ou non, mode RevenueCat (aperçu / réel / simulé), id utilisateur.
- **Nouveau départ** : voir ci-dessous.

### Nouveau départ et « Réinitialiser la progression »
Les deux boutons appellent le même code, `startFresh` (`src/services/reset/index.ts`), puis reviennent à l'écran de
bienvenue, exactement comme une première installation. Inventaire de ce qui est effacé :
- tous les stores persistés (AsyncStorage), listés dans `PERSISTED_STORES` (`src/store/settingsStore.ts`) :
  `skalzy.settings.v1` (réglages, thème, onboarding), `skalzy.progress.v1` (progression, vies, gemmes, quêtes, trophées,
  série, tenues), `skalzy.entitlements.v1` (droits, parrainage, Pro de test), `skalzy.account.v1` (compte, cache et file
  de synchro), `skalzy.notifications.v1`, `skalzy.alerts.v1`, `skalzy.social.v1`, `skalzy.consent.v1` (renonciations) ;
- toute autre clé `skalzy.*` d'AsyncStorage, dont la session Supabase chiffrée (`skalzy.secure.*`) ;
- la clé de chiffrement de la session dans le trousseau iOS (SecureStore `skalzy.session-key.v1`) ;
- la session Supabase (déconnexion locale), les notifications programmées et affichées.
« Réinitialiser la progression » sur un compte connecté efface d'abord la progression du serveur (hors ligne : rien n'est
effacé, message affiché) ; « Nouveau départ » laisse le compte serveur intact. Un nouveau store persisté doit être ajouté
à `PERSISTED_STORES` : `src/__tests__/reset.test.ts` échoue sinon. L'autorisation iOS des notifications, elle, ne peut
pas être retirée par l'app (seulement en supprimant l'app).

## Notifications locales et centre d'alertes

Notifications **locales** uniquement (`expo-notifications`, plugin avec `enableRemoteNotifications: false` :
à passer à `true` le jour où un serveur push arrive). Aucune donnée ne quitte l'iPhone.

- **Autorisation au bon moment** : plus rien à l'onboarding. Après une leçon terminée, « Continuer » ouvre
  l'écran de Puffy (`/notifications-prompt`, « Je peux te rappeler ta série ? ») puis la demande iOS.
  Refus (« Pas maintenant » ou iOS) : pas de nouvelle proposition avant 7 jours (`src/lib/notifications/permission.ts`).
  Si iOS a déjà refusé, le bouton ouvre les Réglages iOS (aussi dans Profil → Notifications).
- **Planification pure** : `src/lib/notifications/planner.ts` (`planNotifications(état) -> liste`), puis
  `src/services/notifications/` annule tout et reprogramme (déclencheurs à date fixe, 7 jours d'avance).
  Appelée au démarrage, au retour au premier plan et à chaque changement de progression (leçon, jeu, révision),
  de droits (achat, Pro), de vies / énergie (pack) ou de réglages (abonnements aux stores, anti-rebond 0,8 s).
- **Types** : rappel quotidien (heure réglable 8:00–21:30, 19:00 par défaut, annulé si l'objectif du jour est atteint),
  série en danger (21:00 si série ≥ 1 et pas de leçon ce jour-là), vies rechargées (retour à 5 par la recharge de 4 h,
  version gratuite seulement, rien en Pro ni pendant l'énergie), fin d'énergie (1 h avant), récap hebdo (dimanche 18:00,
  XP lundi–dimanche), fin d'essai (2 jours avant ; lu sur RevenueCat : entitlement `pro` en `periodType` TRIAL).
- **Garde-fous** : 2 notifications par jour au plus (celles déjà parties comptent ; priorité essai > série > récap >
  rappel > vies > énergie), rien entre 22:00 et 8:00 (les vies passent à 8:00, l'énergie et l'essai la veille à 21:30).
  Messages de Puffy : plusieurs formulations par type (`messages.ts`), jamais deux fois la même de suite.
- **Taper une notification** ouvre `skalzy://…` (leçon en cours, accueil, profil, paywall) ; à 0 vie, une leçon
  ouvre « Plus de vies » (`src/features/notifications/useNotificationTaps.ts`).
- **Réglages** : `/notifications-settings` (un interrupteur par type + heure), persistés dans `src/store/notificationsStore.ts`.
- **Centre d'alertes** : cloche avec badge dans l'en-tête de l'accueil, écran `/alerts`. Journal local
  (`src/store/alertsStore.ts`, `src/lib/alerts.ts`) : badge gagné, filleul inscrit / jours Pro, vies rechargées,
  énergie terminée. Identifiants stables, donc synchronisable plus tard sans doublon.
- Tests : `src/__tests__/notifications.test.ts`.

Captures en dev : `EXPO_PUBLIC_DEV_ROUTE=/notifications-prompt` ou `/notifications-settings` ; `EXPO_PUBLIC_DEV_ALERTS=demo`
remplit le centre d'alertes. Captures : `../docs/screenshots/v6/`.

**À vérifier sur un vrai appareil** (build de dev ou TestFlight, pas vérifiable par les tests ni l'export) :
la vraie demande iOS et le refus définitif, la réception des notifications à l'heure (app fermée, appareil verrouillé,
mode Concentration), le tap qui ouvre le bon écran à froid comme à chaud, le retour depuis les Réglages iOS,
le changement de fuseau horaire / heure d'été, la fin d'essai réelle (sandbox StoreKit), et la limite iOS de 64
notifications en attente (le plan en programme au plus ~20). Dans Expo Go, les notifications locales marchent
mais avec des avertissements (« not fully supported »).

## Motivation façon Duolingo (vague 1)

Règles pures dans `src/lib/motivation/` (tests : `src/__tests__/motivation.test.ts`), état dans `progressStore`
(version 4, migration `src/store/progressMigrations.ts`), écrans `/shop`, `/trophies`, `/stats`, composants `src/features/motivation/`,
cycle de vie `src/services/motivation/session.ts` (démarrage, premier plan, chaque minute).
- **Gemmes 💎** (`gems.ts`) : leçon +5, sans faute +5, mini-jeu +5, quiz réussi +20 la 1re fois (+5 ensuite), quêtes +10 à +20,
  coffre 15 à 30, trophées 10 / 25 / 50 / 100 selon le palier. Jamais achetables, jamais sous 0. En-tête : pastille animée (« +N »).
- **Boutique** (`shop.ts`) : gel de série 200 💎 (2 max), recharge +5 vies 350 💎 (version gratuite), tenues de Puffy
  (lunettes 250, casquette 300, écharpe 350, couronne 800) dessinées en emoji positionné par pose (`components/PuffyOutfit.tsx`).
- **Quêtes du jour** (`quests.ts`) : 3 quêtes de types différents tirées par une graine = date (FNV-1a + mulberry32), récompense
  à la complétion, coffre quand les 3 sont faites. Carte sur l'accueil.
- **Gel / réparation** (`streakGuard.ts`) : chaque jour manqué consomme un gel ; pas assez de gels pour tous les jours manqués =
  série perdue (gels gardés). Réparation 48 h après la perte d'une série ≥ 3 jours : 400 💎, gratuite en Pro. Alerte + message de Puffy.
- **Trophées** (`trophies.ts`) : série 3/7/30/100 (le 4e palier est « diamant »), XP, modules, mini-jeux parfaits, leçons sans faute,
  révisions, parrainages. Chaque palier une seule fois ; alerte et bandeau avec confettis.
- **Stats** (`stats.ts`) : XP 7 jours, calendrier du mois (jours actifs, protégés, manqués), précision du 1er coup,
  temps estimé (écart entre réponses plafonné à 1 min, 20 s par réponse isolée, 90 s par mini-jeu), modules terminés (quiz réussi) / 26.
- **Entraînement libre** (`training.ts`, `/review?mode=training`) : échéance = dernière erreur + 24 h / 2^(n-1) (≥ 1 h) pour un raté n fois,
  vu + 3 jours sinon (+ 7 jours après une bonne réponse à l'entraînement). 2 XP par bonne réponse, 1 à 3 💎, pas de vie, erreurs gratuites.
  La révision « +1 vie » (`/review`) est inchangée.

Captures en dev : `EXPO_PUBLIC_DEV_MOTIVATION=demo|chest|frozen|lost` (avec `EXPO_PUBLIC_DEV_ROUTE=/learn`). Captures : `../docs/screenshots/v7/`.

### Synchro des données de motivation
Voir « Gemmes côté serveur, ligues, amis » plus bas (migration 0002). Restent locaux : stats d'apprentissage,
jours protégés, calendrier et répétition espacée (`learning`, `protectedDays`, `activeDays`, `practicedAt`).

## Gemmes côté serveur, ligues, amis (migration 0002)

Code contre les RPC de `../docs/supabase-setup.md` (« RPC disponibles »). **Sans la migration 0002** (colonne
`user_stats.gems` absente), **en invité ou hors ligne**, tout continue de marcher en local comme avant.

- **Mode des gemmes** (`progressStore.gemsMode`) : `local` (invité, ou serveur sans 0002) ou `server` (compte connecté,
  décidé à la synchro). Passage en `server` : solde, gels et tenues **du serveur** ; rien de l'invité n'est importé
  (anti-triche), message « Tes gemmes repartent de zéro, mais ta progression est sauvegardée » (accueil du compte + profil).
- **Gains** (`src/lib/motivation/claims.ts`) : chaque récompense devient une réclamation `claim_gems(source, ref)`
  (leçon / sans faute / jeu : `id` ou `id@<uuid de tentative>` si rejoué, `quiz_first`, `quest` `AAAA-MM-JJ:<quête>`,
  `chest`, `trophy` `<id>:<palier>`). Affichage optimiste au barème serveur, puis **solde = réponse du serveur + réclamations
  encore en attente**. File hors ligne (`sync/queue.ts`, op `claim`) : une réclamation passe **toujours après une synchro**
  (la leçon doit être dans `lesson_completions`), et un `non_merite` déclenche une synchro de rattrapage puis un seul
  nouvel essai. Même référence au rejeu = `deja_reclame`, jamais de double crédit. Quiz rejoué et entraînement : pas de
  gain serveur (0 affiché sur un compte).
- **Coffre** : le montant affiché est celui renvoyé par la RPC (20 côté serveur), avec un message si `deja_reclame` / `plafond`.
- **Boutique** (`src/services/gems/shop.ts`) : `spend_gems(item)` ; solde baissé tout de suite, puis valeur du serveur ;
  refus (`insuffisant`, `max`, `deja_possede`, `pro`) ou coupure = rien de débité. Réparation gratuite en Pro : pas d'appel.
- **Gels, tenue, trophées, quêtes** (`src/services/sync/motivation.ts`) : gels écrits seulement à la baisse (consommés ici
  depuis la dernière synchro), tenue portée écrite si elle a changé ici, trophées au palier max, quêtes du jour fusionnées
  par maximum (INSERT ou UPDATE de `progress`, seules colonnes autorisées).
- **Ligues** (onglet « Ligue », `src/app/(tabs)/league.tsx`, règles `src/lib/social/league.ts`) : badge du palier
  (Bronze → Diamant, losange « gemme » + emblème), classement `get_my_league`, zones promotion (top 7) / relégation
  (5 derniers) colorées, ta ligne mise en avant, compte à rebours jusqu'à **lundi 00:00 heure de Paris** (règle européenne
  de l'heure d'été codée en dur, indépendante du fuseau de l'iPhone), écran animé de fin de semaine (montée / descente,
  fondu simple avec « Réduire les animations »). Invité : invitation à créer un compte.
- **Amis** (`/friends`, entrée dans le profil) : recherche par pseudo ou code ami, demandes reçues / envoyées
  (accepter, refuser, annuler), fil trié par XP de la semaine avec la série, retirer / bloquer (feuille d'actions iOS),
  « Partager mon code ami » (même partage que le parrainage).
- **Centre d'alertes** : « promu / relégué en ligue » et « demande d'ami reçue » (relus au démarrage, à la connexion et au
  retour au premier plan, 2 min mini entre deux lectures). Pas de push serveur.
- **Suppression du compte** (`/account/delete`, `src/services/auth/deletion.ts`) : compte Apple = nouvelle feuille Apple
  (`authorizationCode` frais) puis Edge Function `delete-account` ; `428` = feuille rouverte ; feuille annulée = proposition
  de supprimer sans révocation (`force: true`) + chemin Réglages pour retirer Skalzy ; fonction injoignable / 5xx =
  repli sur la RPC `delete_my_account`. Compte email : appel direct.
- Tests : `gems-server.test.ts`, `gems-store.test.ts`, `social.test.ts`, `delete-account.test.ts` (client simulé :
  `src/test-utils/fakeSupabase.ts`, avec RPC calculées et Edge Functions).

Captures en dev : `EXPO_PUBLIC_DEV_SOCIAL=league|promoted|relegated|outside` (ligue de 30 et amis simulés, sans serveur),
avec `EXPO_PUBLIC_DEV_ROUTE=/league` ou `/friends`. Captures : `../docs/screenshots/v9/`.

## Finitions : mode sombre, sons, accessibilité

### Mode sombre
- `src/theme/themes.ts` : chaque thème (Menthe, Indigo, Corail, Noir & Lime) a une variante claire (`THEMES`) et sombre
  (`DARK_THEMES`) ; `getTheme(id, scheme)`. Jetons ajoutés : `onProgress`, `onError`, `onXp`, `success`, `xpDark`,
  `onColor`, `inverse*` (carte Pro, bulle d'aide), `scrim`. Constantes hors palette : `TIER_COLORS`, `SHADOW`, `SHINE`,
  `MOCK_PAGE` (la maquette de page du mini-jeu « Repère l'erreur » reste claire exprès : c'est une page web).
- Réglage **Profil → Préférences → Apparence** : Automatique (suit iOS, par défaut), Clair, Sombre
  (`settingsStore.appearance`, `useTheme` + `resolveScheme`). Le choix est aussi poussé à iOS (`Appearance.setColorScheme`)
  pour les alertes, le clavier et les interrupteurs ; la barre d'état passe en clair sur fond sombre.
- `app.json` : `userInterfaceStyle: "automatic"`, écran de lancement sombre (`expo-splash-screen` → `dark`).
- Contraste WCAG AA vérifié par `src/__tests__/theme.test.ts` (texte / fond, texte sur bouton, carte inversée…,
  8 palettes) ; `readableOn(fond)` (`src/theme/contrast.ts`) choisit blanc ou noir sur les pastilles de couleur variable.
- Règle : **aucune couleur en dur hors de `src/theme/`** (`grep -rnE '#[0-9A-Fa-f]{3,8}' src | grep -v src/theme` ne renvoie que des tests).

### Sons
- `scripts/generate-sounds.mjs` **synthétise** les 7 sons (rien n'est téléchargé) : sinus + harmoniques douces, enveloppes
  ADSR, petits arpèges. WAV PCM 16 bits mono 44,1 kHz, < 1 s et < 60 000 octets chacun (≈ 0,68 s maximum à ce format).
  `node scripts/generate-sounds.mjs` réécrit `assets/sounds/` : `correct`, `wrong`, `lessonComplete`, `gems`, `chest`, `trophy`, `tap`.
- Lecture : `src/services/sounds/` avec **expo-audio** (`createAudioPlayer`, préchargés au démarrage, libérés à la fermeture).
  Session audio `playsInSilentMode: false` (muet avec l'interrupteur silencieux) et `interruptionMode: "mixWithOthers"`
  (la musique de l'utilisateur continue). Plugin `expo-audio` sans micro ni lecture en arrière-plan.
- Branchés sur : bonne / mauvaise réponse (leçons, tri express, chrono), fin de leçon / quiz / révision / mini-jeu,
  gemmes gagnées (pastille d'en-tête), coffre des quêtes, trophée, tap léger sur les tuiles de réponse.
- **Profil → Préférences → Sons** pour tout couper (`settingsStore.soundsEnabled`).
- `expo-audio` est un module natif : il faut un build de dev (voir plus bas), pas Expo Go.

### Accessibilité
- Rôles et libellés VoiceOver sur les éléments interactifs ; `Button` accepte un `accessibilityLabel` distinct du texte
  visible (emoji, flèches).
- **Tri express** : boutons « Gauche : … » / « Droite : … » sous la carte (aucun geste nécessaire) et actions VoiceOver
  sur la carte (balayer vers le haut / bas).
- **Remettre dans l'ordre** : flèches monter / descendre (44 pt) sur chaque élément placé, plus les actions VoiceOver
  « Monter », « Descendre », « Retirer » (`moveItem` dans `engine/shuffle.ts`).
- **Dynamic Type** : plafonds dans `FONT_SCALE` (`theme/tokens.ts`) — texte 1,8×, titres 1,4×, en-tête de stats 1,35×,
  pastilles et icônes dans un cercle 1,2×.
- Cibles de 44 pt minimum (`HIT`) : recherche, puces, liens légaux, « Restaurer », flèches.
- Tests : `src/__tests__/a11y-components.test.tsx` (Button, ChoiceTile, IconButton, SegmentedControl, StatPill,
  ProgressBar, Txt en sombre) avec `@testing-library/react-native`.

## Installer Skalzy sur ton iPhone

Expo Go ne suffit plus (sons, Sign in with Apple, achats) : on fabrique **ta propre app de développement** avec
EAS, le service de build d'Expo, dans le cloud. Pas besoin de Xcode.

> Tape chaque commande dans le terminal de Claude Code **avec le `!` devant** (exemple : `! eas login`) : elle
> s'exécute chez toi et je vois le résultat. Toutes se lancent depuis le dossier `mobile/`.

### 1. Une seule fois : préparer
1. Installe l'outil EAS : `! npm i -g eas-cli`
2. Connecte-toi à ton compte Expo (crée-le sur expo.dev si besoin) : `! eas login`
3. Lie le projet à ton compte : `! eas init`
   Il ajoute un identifiant de projet (`extra.eas.projectId`) dans `app.json` : c'est normal, garde-le.
4. Déclare les clés publiques dans EAS (le fichier `.env.local` reste sur ton Mac et **n'est jamais envoyé** :
   il est dans `.gitignore`, et EAS n'envoie pas les fichiers ignorés). Elles sont publiques (elles finissent dans l'app),
   donc la visibilité « plain text » suffit. Remplace `…` par les valeurs de ton `.env.local` :
   ```
   ! eas env:create --name EXPO_PUBLIC_SUPABASE_URL --value "https://kkxafwuxslvpxiekmnxy.supabase.co" --environment development --environment preview --environment production --visibility plaintext
   ! eas env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "…" --environment development --environment preview --environment production --visibility plaintext
   ! eas env:create --name EXPO_PUBLIC_REVENUECAT_API_KEY --value "test_…" --environment development --environment preview --visibility plaintext
   ! eas env:create --name EXPO_PUBLIC_REVENUECAT_API_KEY --value "appl_…" --environment production --visibility plaintext
   ```
   Dans les versions récentes d'eas-cli, `env:create` est remplacée par **`eas env:set`** (mêmes options) : si la
   commande affiche « deprecated », utilise `eas env:set`. Vérifie avec `! eas env:list --environment development`.
   Chaque profil de `eas.json` lit son environnement (`"environment": "development" | "preview" | "production"`) :
   **aucune clé n'est écrite dans `eas.json`**. La clé RevenueCat de production (`appl_…`) arrive quand RevenueCat est prêt ;
   sans elle, le build de production n'a pas d'achats réels.
5. Enregistre ton iPhone (Apple n'installe une app de test que sur les appareils déclarés) : `! eas device:create`
   Choisis « Website », ouvre le lien ou le QR code **sur l'iPhone**, installe le profil proposé
   (Réglages → Général → VPN et gestion de l'appareil si iOS le demande).
6. Sur l'iPhone, active le **mode développeur** : Réglages → Confidentialité et sécurité → Mode développeur → activer,
   puis redémarre (iOS te le propose après la 1re installation).

### 2. Fabriquer l'app de développement
```
! eas build --profile development --platform ios
```
- EAS te demande de te connecter à ton compte Apple Developer (équipe `6DKW9Y76F7`) et propose de créer
  les certificats et le profil de provisionnement : réponds **oui** à tout, il s'en occupe.
- Le build prend 10 à 20 minutes. À la fin, un **QR code** et un lien s'affichent (aussi sur expo.dev → Builds).
- Scanne le QR code avec l'appareil photo de l'iPhone → « Installer ». L'icône Skalzy apparaît sur l'écran d'accueil.
- À refaire **seulement** quand on ajoute un module natif (comme `expo-audio`) ou qu'on change `app.json`.
  Pour le code TypeScript, l'étape 3 suffit.

### 3. Lancer l'app au quotidien
```
! npx expo start --dev-client
```
L'iPhone et le Mac sur le même Wi-Fi : ouvre l'app Skalzy (de développement), elle trouve le serveur
(ou scanne le QR code du terminal). Les modifications du code s'affichent en direct.
En local, les clés viennent de `.env.local`.

### 4. Version de test pour d'autres personnes (facultatif)
`! eas build --profile preview --platform ios` : une app autonome (sans serveur de dev), installable par QR code
sur les iPhone enregistrés avec `eas device:create`.

### 5. TestFlight puis App Store
```
! eas build --profile production --platform ios
! eas submit --platform ios --profile production
```
- `production` : distribution **store**, numéro de build incrémenté tout seul (`autoIncrement`, il modifie
  `ios.buildNumber` dans `app.json` : garde ce changement dans Git).
- `eas submit` envoie le build à App Store Connect (app `6842653521`, déjà renseignée dans `eas.json`).
  Astuce : `! eas build --profile production --platform ios --auto-submit` fait les deux d'un coup.
- Après 5 à 30 minutes de traitement par Apple, le build apparaît dans App Store Connect → TestFlight.
  Ajoute-toi comme testeuse interne, installe l'app **TestFlight** sur l'iPhone et accepte l'invitation.
- `ITSAppUsesNonExemptEncryption: false` est déjà dans `app.json` : pas de question sur le chiffrement à chaque build.

### 6. TestFlight interne avec les Outils de test
Pour que les testeuses internes aient le menu « Outils de test » (Pro simulé, nouveau départ…) dans un vrai build :
```
! eas build --profile testflight --platform ios --auto-submit-with-profile=production
```
- Le profil `testflight` (`eas.json`) reprend `production` et ajoute `EXPO_PUBLIC_TEST_TOOLS=1`. Le profil `production`
  force `EXPO_PUBLIC_TEST_TOOLS=0` : un build App Store n'a **jamais** les outils, même si la variable traîne ailleurs.
- `.env.local` n'est jamais envoyé à EAS (fichier ignoré) : la variable vient uniquement du profil.
- Dans App Store Connect → TestFlight, donne ce build **au groupe interne uniquement**, et ne l'envoie **jamais** en
  revue App Store : pour la publication, refais un build avec `--profile production`.
- Vérifie dans l'app : Profil → section « Outils de test » présente ; sur le build `production`, elle est absente.

### Réglages iOS déjà en place (`app.json`)
`bundleIdentifier` `app.skalzy.ios`, `buildNumber`, `appleTeamId` `6DKW9Y76F7`, langue de développement `fr`,
`CFBundleLocalizations: ["fr"]` et `locales.fr` (`locales/fr.json`) : l'app est déclarée en français, donc le bouton
« Se connecter avec Apple » et les textes système s'affichent en français dans le build natif.

## Reste à faire (hors MVP)
Notifications push serveur (filleul inscrit, nouveau module : jeton APNs + Edge Function), synchro du centre d'alertes, webhook RevenueCat -> `purchases_ledger`,
universal links (`applinks:skalzy.app`),
icône d'app. Sons, mode sombre et accessibilité : à valider sur un vrai iPhone (VoiceOver, Dynamic Type au maximum, interrupteur silencieux).
