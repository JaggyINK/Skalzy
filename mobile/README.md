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
- **Skalzy Pro** : `src/services/purchases.ts` (interface prête pour RevenueCat, mock), droits dans `src/store/entitlementsStore.ts`.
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

## Reste à faire (hors MVP)
Notifications réelles (expo-notifications, l'onboarding est un stub), RevenueCat réel, validation serveur du parrainage,
universal links (`applinks:skalzy.app`), Supabase + Sign in with Apple,
mode sombre, icône d'app, sons.
