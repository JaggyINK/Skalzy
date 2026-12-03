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
npm test               # jest-expo : correction des 7 types, session, série/cœurs, markdown, tout le contenu
npx expo export --platform ios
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
  (double confirmation, RPC `delete_my_account`, retour à l'onboarding).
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
- **Production** : remplacer la clé `test_` par la clé iOS `appl_…` (le Test Store est refusé en release).

Captures en dev : `EXPO_PUBLIC_DEV_CHECKOUT=hearts5` (avec `EXPO_PUBLIC_DEV_LIVES=empty` et `EXPO_PUBLIC_DEV_ROUTE=/out-of-hearts`)
ouvre directement la feuille d'achat d'un pack.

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

## Reste à faire (hors MVP)
Notifications push serveur (filleul inscrit, nouveau module : jeton APNs + Edge Function), synchro du centre d'alertes, webhook RevenueCat -> `purchases_ledger`,
révocation du jeton Apple à la suppression du compte (fonction serveur + clé .p8), universal links (`applinks:skalzy.app`),
mode sombre, icône d'app, sons.
