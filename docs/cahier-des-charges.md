# Skalzy — Cahier des charges (v0.3)

_Dernière mise à jour : 05/12/2026. Légende : [x] fait et vérifié · [~] en cours · [ ] à faire._

> Application **iOS** d'apprentissage de l'e-commerce, au format Mimo / Duolingo :
> leçons courtes, exercices interactifs, gamification.

## 1. Décisions prises

| Sujet | Décision |
|---|---|
| Nom | **Skalzy** |
| Plateforme | **iOS uniquement** (iPhone d'abord, iPad ensuite) |
| Langue | **Français** au lancement, **anglais** dans une version majeure suivante |
| Ton | Comme Duolingo : tutoiement, chaleureux, drôle par touches |
| Style visuel | Simple et épuré, police Nunito (maquettes : lien privé) |
| Thèmes | **4 thèmes au choix de l'utilisateur** (onboarding + réglages) : Menthe, Indigo, Corail, Noir & Lime. Le thème change les couleurs de l'app ET la couleur de Puffy |
| Mascotte | **Puffy le poisson-globe**, en 3D, décliné dans les 4 couleurs (`assets/mascot/`). Il gonfle quand la série grandit |
| Contenu | 26 modules, tous complets dès le lancement |
| Domaines | skalzy.com, skalzy.fr, skalzy.app — disponibles, **non réservés** |

Promesse : « Apprends à lancer et scaler ton business en ligne, 5 minutes par jour. »
Cible : débutants 18-35 ans qui veulent lancer un business en ligne.

## 2. Concept pédagogique

- **Parcours** → **Modules** → **Leçons** (3 à 5 min) → **Exercices**
- Chaque leçon : 2 à 4 cartes d'explication puis 8 à 10 exercices
- Types d'exercices : QCM, vrai/faux, texte à trous, remettre dans l'ordre, associer des paires, **mise en situation**, **calcul** (ROAS, marge, CPA…)
- Quiz final + badge à la fin de chaque module
- Format détaillé : `content/SCHEMA.md` — programme : `content/curriculum.json`

## 3. Gamification

- XP par leçon, niveaux
- Série de jours (streak) + rappel quotidien (notification)
- Vies (version gratuite limitée)
- **Gemmes** : gagnées en jouant et achetables, dépensées dans la boutique (tenues de Puffy, gel de série, recharge de vies)
- Ligues hebdomadaires (v1.1)
- Badges par module
- Mascotte animée qui réagit (bonne réponse, erreur, série)

## 4. Modules (26)

| Parcours | Modules |
|---|---|
| 🧭 Démarrer | 1 Bienvenue · 2 Pré-requis · 3 Budget · 4 Outils indispensables |
| 🔍 Trouver son business | 5 Niche · 6 Problème/solution · 7 Analyse de marché · 8 Persona · 9 Sourcing |
| 🏗️ Construire | 10 Site no-code · 11 Hébergement · 12 App no-code · 13 Paiements · 14 Gestion de boutique |
| 📣 Vendre | 15 Bases du marketing · 16 Marketing digital · 17 Marketing organique · 18 Marketing ads · 19 TikTok · 20 Meta Ads · 21 YouTube · 22 Personal branding |
| 🤖 IA & automatisation | 23 Outils IA · 24 Contenu animé & UGC IA · 25 Agents IA · 26 Automatisation |

Plus tard : analyse avancée des pubs, email marketing, SAV, juridique et statut.

## 5. Modèle économique

- **Version gratuite** : **3 modules maximum** (au choix de l'utilisateur), **5 vies maximum**
  - Recharge automatique : **1 vie toutes les 4 h** (5 vies pleines en 20 h)
  - **Révision** : une session de 5 exercices déjà vus, réussie, rend 1 vie (3 fois par jour maximum)
  - Plus de vies → écran avec 3 choix : pack de vies, vies illimitées 24 h / 7 jours, ou Skalzy Pro (mis en avant)
- **Packs (achats Apple consommables)** :
  - Vies : **5 vies = 0,99 €** (le stock peut dépasser 5 avec un pack). Le pack 15 vies est abandonné (jamais soumis à Apple)
  - Vies illimitées (anciennement « énergie ») : **24 h = 3,99 €** · **7 jours = 6,99 €**, décomptées dès l'achat
  - Gemmes : **500 = 0,99 €** · **1 500 = 2,99 €** · **4 000 = 6,99 €**
- **Économie du jeu** :
  - **XP** : mesure la progression seulement (niveaux, ligues, objectif du jour), ne s'achète pas et n'achète rien
  - **Gemmes** : monnaie virtuelle, gagnées en jouant (leçons, mini-jeux, quêtes, coffres, trophées ; plafond anti-triche 800/jour) **et** achetables. Sans valeur monétaire, non remboursables ni échangeables, perdues à la suppression du compte (CGU, article 7 bis)
  - **Boutique** (prix en gemmes, contrôlés par le serveur) : gel de série 200 (2 max), recharge de vies 350, réparation de série 400, **16 tenues de Puffy**
    - Classiques : lunettes 250 · casquette 300 · écharpe 350 · couronne 800
    - Métiers : livreur (courier) 900 · casque support (headset) 1 000 · casque de chantier (hardhat) 1 100 · costume (suit) 1 200
    - Saisons : été (summer) 1 000 · fête (party) 1 100 · sorcière (witch) 1 200 · père Noël (santa) 1 400
    - Prestige : super-héros (hero) 2 500 · astronaute (astronaut) 3 000 · boss 3 500 · couronne de diamants (diamond-crown) 4 000
- **Skalzy Pro** : tous les modules et mini-jeux, vies illimitées
  - **9,99 €/mois**
  - **59,99 €/an** (≈ 5 €/mois, −50 %) avec **7 jours d'essai gratuit** — offre mise en avant
- **Parrainage** : **1 filleul inscrit = 1 jour de Pro offert** au parrain (cumulable) ; **le filleul reçoit 3 jours de Pro** à l'inscription avec le code. Lien/code de parrainage partageable depuis le profil
- Achats via **l'In-App Purchase d'Apple** (obligatoire sur iOS pour du contenu numérique) : Apple prélève 15 % (Small Business Program, < 1 M$/an) à 30 %

## 6. Stack technique (iOS)

| Brique | Choix | Pourquoi |
|---|---|---|
| App | **React Native + Expo**, cible iOS uniquement | Développement rapide, animations fluides (Reanimated), mises à jour du contenu sans repasser par la review Apple, Android possible plus tard sans tout réécrire |
| Build & publication | EAS Build + EAS Submit → App Store Connect / TestFlight | Pas besoin de gérer les certificats à la main |
| Backend | Supabase (auth, base de données, progression) | Gratuit au début, simple |
| Connexion | **Sign in with Apple** + email | Apple impose Sign in with Apple si on propose une connexion tierce |
| Abonnements | RevenueCat (au-dessus de StoreKit) | Gère les abonnements, essais, restaurations |
| Notifications | Expo Notifications (APNs) | Rappels de série |
| Contenu | JSON versionné, embarqué dans l'app + mise à jour à distance | Fonctionne hors ligne |
| Analytics | PostHog (à confirmer) | |

Respect des règles iOS : Human Interface Guidelines, taille de texte dynamique, mode sombre, VoiceOver, retours haptiques.

## 7. Organisation en agents

| Agent | Rôle | Statut |
|---|---|---|
| Rédacteurs | 26 modules + 78 mini-jeux | ✅ terminé |
| Vérificateurs | Exactitude, cohérence, ton (107 corrections au total) | ✅ terminé (reste les points `toVerify`) |
| Designer UX/UI | Mascotte, palettes, illustrations, écrans | ✅ identité faite · icône d'app à faire |
| Développeur iOS | App Expo | ✅ fonctionnalités complètes (ligues et amis compris) |
| Développeur backend | Supabase, comptes, synchro | ✅ 0001 installée · 0002, 0003, 0004, 0005 + fonctions serveur à installer |
| Marketing & ASO | Fiche App Store, captures, lancement | ⬜ |

## 8. Feuille de route complète

### Phase 0 — Fondations
- [x] Nom : Skalzy
- [x] Décisions : iOS, FR puis EN, ton Duolingo, style épuré
- [x] Programme détaillé des 26 modules (`content/curriculum.json`)
- [x] Format des leçons et exercices (`content/SCHEMA.md`) + validateur (`scripts/validate-content.mjs`)
- [x] Dépôt GitHub `JaggyINK/Skalzy` — 1er commit poussé le 03/12/2026 (public, choix assumé pour l'instant)
- [x] Projet Supabase créé et relié (URL + clé publique dans `mobile/.env.local`, hors Git)
- [x] **Toi** : réserver skalzy.com, skalzy.fr et skalzy.app (vérifiés disponibles, pas encore achetés) — fait le 04/12/2026 : .app et .com chez Cloudflare, .fr chez OVH
- [ ] **Toi, plus tard** : vérifier la marque sur INPI / TMview, puis déposer « Skalzy » (classes 9 et 41)
- [x] Compte Apple Developer : déjà actif
- [~] **Toi, après la publication sur l'App Store** : réserver @skalzy sur TikTok, Instagram, YouTube — Instagram app.skalzy, page Facebook et chaîne YouTube créés ; TikTok à faire

### Phase 1 — Contenu
- [x] Rédaction des 26 modules — 231 leçons, 2 341 exercices, tous valides (03/12/2026)
- [x] Passe de vérification : 85 corrections sur les 26 modules (rapports dans `docs/relecture/`)
- [x] Vérification des infos datées avec sources officielles : 181 points, 18 corrigés, nouveautés 2026 ajoutées (AI Act, rétractation en ligne, paiement fractionné, douane colis ≤ 150 €, CIBS) — rapports `docs/relecture/verification-faits-*.md`
- [ ] Revérifier les points restés « volatils » juste avant la publication (≈ 86, surtout TikTok, Meta et fiscalité)
- [ ] Relecture humaine d'un échantillon par toi

### Phase 2 — Identité visuelle
- [x] Mascotte : Puffy, rendu 3D dans les 4 couleurs (`assets/mascot/puffy-*.png`)
- [x] Palettes : les 4 sont gardées, au choix de l'utilisateur
- [x] Icône d'app : Puffy diplômé qui sort d'un sac « S » corail (`assets/icon/skalzy-icon-1024.png`) — e-commerce + apprentissage + marque
- [x] 24 poses de Puffy (6 poses × 4 couleurs) : bravo, oups, fête, réfléchit, gonflé, dégonflé (`assets/mascot/poses/`)
- [x] 64 icônes 3D maison (`assets/icons/`) à la place des emojis Apple : composant `<Icon>`, zéro emoji dans l'interface, garde-fou `no-emoji.test.ts` (04/12/2026)
- [ ] Design system : couleurs, typographie, composants

### Phase 3 — App iOS (MVP)
- [x] Projet Expo SDK 58, iOS uniquement (`mobile/`)
- [x] Onboarding : objectif, rythme quotidien, choix du thème (notifications : écran seulement)
- [x] Carte des parcours et modules
- [x] Moteur de leçon : cartes + 7 types d'exercices + retours (haptique, Puffy)
- [x] Fin de leçon : XP, série, mascotte
- [x] Profil : XP, niveau, série, badges, changement de thème
- [x] Vies : 5 max, recharge 1 / 4 h, révision = +1 vie (3/jour), écran « Plus de vies » — 21 tests
- [x] Packs de vies et de vies illimitées (24 h / 7 j) — achats simulés, prêts pour RevenueCat
- [x] Qualité du code : linter à 0 erreur / 0 warning (sans désactivation de règles)
- [x] Base Supabase : schéma, sécurité (RLS), parrainage et suppression de compte côté serveur — 10 tests passés sur Postgres jetable (`supabase/`)
- [x] Parrainage : fenêtre de 7 jours + anti-parrainage croisé — 12 tests SQL passés
- [x] **Toi** : installer le schéma dans Supabase en suivant `docs/supabase-setup.md` — migrations 0001 à 0006 installées
- [x] Comptes dans l'app : Apple, email + mot de passe, lien magique, mot de passe oublié, mode invité, fusion invité → compte, synchro avec file hors ligne, suppression du compte — 97 tests (client Supabase simulé)
- [ ] Tester les comptes pour de vrai : après installation du schéma Supabase (lien magique, synchro) et dans un build natif (Sign in with Apple)
- [x] Croix de l'écran de connexion corrigée (safe areas)
- [x] Mode hors ligne (contenu embarqué)
- [x] Accueil = menu des parcours et modules (cartes illustrées), plus une liste complète
- [x] Recherche de modules (titre, thèmes, mots-clés) — onglet Explorer
- [x] Illustration 3D par module (26) dans le style de Puffy (`assets/modules/`)
- [x] Contenu des mini-jeux : 78 jeux (3 par module, 5 types), validés automatiquement et relus (22 corrections, `docs/relecture/mini-jeux-*.md`)
- [x] Mini-jeux jouables dans l'app (5 moteurs de jeu)
- [x] Animations : entrées d'écran, Puffy qui rebondit, confettis, transitions
- [x] Version gratuite limitée à 3 modules + paywall Skalzy Pro (9,99 €/mois · 59,99 €/an) — achats simulés, RevenueCat en phase 4
- [x] Parrainage : 1 filleul = 1 jour Pro, filleul = 3 jours Pro (écran + partage ; validation côté serveur en phase 4)
- [x] Configuration EAS (dev / preview / production), expo-dev-client, expo-doctor 20/20
- [ ] **Toi** : créer un compte expo.dev puis installer l'app sur ton iPhone (README › « Installer Skalzy sur ton iPhone »)
- [x] Mode sombre (4 thèmes × clair/sombre, contrastes AA testés), sons synthétisés désactivables, accessibilité (VoiceOver, Dynamic Type, cibles 44 pt) — 230 tests
- [ ] Contraste AA des pastilles série/XP de l'en-tête en mode clair
- [ ] Écouter les sons et tester VoiceOver / texte agrandi sur un vrai iPhone

### Phase 3 bis — Un « Duolingo complet »
Comptes et identification :
- [ ] Connexion **Sign in with Apple**, email + mot de passe, **lien magique** par email, mot de passe oublié
- [ ] Mode invité (commencer sans compte, créer le compte pour sauvegarder) et fusion de la progression
- [ ] Profil : pseudo, avatar (Puffy de sa couleur + accessoires), suppression du compte (obligatoire App Store)

Notifications et alertes (si autorisées) :
- [x] Demande d'autorisation au bon moment (après la 1ère leçon, écran de Puffy ; pas de relance avant 7 jours après un refus)
- [x] Rappel quotidien à l'heure choisie, série en danger à 21:00, vies rechargées, fin des vies illimitées, récap du dimanche, fin d'essai — max 2/jour, rien de 22:00 à 8:00 — 42 tests
- [x] Réglages par type de notification + messages de Puffy variés (jamais deux fois de suite le même)
- [x] Centre d'alertes dans l'app (cloche + badge) : badges, parrainage, vies, vies illimitées
- [x] Barre du haut touchable : feuilles « Ta série » (calendrier, gels, rappel), « XP » (barèmes, packs, Pro) et « Tes vies » (recharge en direct, révision, packs, Pro) ; erreur RevenueCat d'Expo Go interceptée — 344 tests
- [ ] Vérifier les notifications sur un vrai iPhone (heure d'arrivée app fermée, tap, changement d'heure)
- [ ] Notifications push serveur (nouveau module dispo, filleul inscrit) — clé APNs + serveur, plus tard

Motivation façon Duolingo :
- [x] Objectif quotidien d'XP + **quêtes du jour** (3 par jour, coffre bonus)
- [x] **Gel de série** (200 💎, 2 max) et réparation de série (48 h, 400 💎 ou gratuit en Pro)
- [x] Serveur (migration 0002) : gemmes et boutique côté serveur (anti-triche), ligues hebdomadaires (Bronze → Diamant), amis, webhook RevenueCat, révocation Apple — tests SQL + 11 tests des fonctions serveur
- [x] **Toi** : installer la migration 0002 et déployer les 2 fonctions serveur (`docs/supabase-setup.md` › Migration 0002)
- [x] Dans l'app : onglet Ligue, écran Amis, gemmes côté serveur (anti-triche), suppression de compte avec révocation Apple — 272 tests
- [x] **Ligues hebdomadaires** (Bronze → Diamant, top 7 promus, 5 derniers relégués)
- [x] **Trophées** à paliers bronze / argent / or / diamant (série, XP, modules, jeux et leçons parfaits, révisions, parrainages)
- [x] **Gemmes** gagnées en jouant + boutique : gel de série, recharge de vies, tenues de Puffy
- [x] **Entraînement libre** : répétition espacée des exercices ratés
- [x] Amis : recherche, demandes, fil (série + XP), blocage, code ami partageable
- [x] Écran stats : XP des 7 jours, calendrier de série, précision, temps, modules terminés — vague 1 : 36 tests (194 au total)
- [x] Gemmes, gels, trophées, tenues et quêtes synchronisés avec Supabase (mode local conservé en invité)
- [x] Sons (désactivables) et mode sombre
- [x] Parcours de module vivant : tracé en pointillés (Bézier), fond aquatique (bulles, parallaxe), Puffy sur le nœud en cours, étapes, en-tête éditorial (captures `docs/screenshots/v10/`)
- [x] Onboarding complet : objectif, niveau, rythme, thème, compte (Apple / e-mail, « Plus tard »), offre Pro douce (« Continuer gratuitement ») — tests des étapes et du saut du compte
- [x] Onglet Modules : niveau (4 choix, modifiable dans le Profil), module recommandé, parcours recommandé par niveau (`lib/levelPath.ts`, testé), étapes reliées en pointillés (captures `docs/screenshots/v13/`)
- [x] **Thèmes et objectifs** (onglet Explorer) : 9 objectifs concrets, chacun 7 à 8 leçons choisies dans plusieurs modules (`lib/goals.ts`), grille en cascade, écran d'objectif avec progression et accès freemium / paywall / vies identiques aux autres écrans — 21 tests, 365 au total (captures `docs/screenshots/v14/`)
- [~] **Demande à Puffy** (Explorer, écran `ask`) : questions sur les cours, 100 % sur l'iPhone, sans clé ni serveur. Recherche BM25 hors ligne dans les 780 cartes (`lib/ask/retrieve.ts`) ; réponse rédigée par le modèle d'Apple (Foundation Models, iOS 26+, module natif local `modules/puffy-ai`) uniquement à partir des extraits, avec les leçons sources ; sinon (iPhone non compatible, Apple Intelligence désactivée, Expo Go) les passages des cours et la raison. Fait : moteur Swift compilé contre le SDK iOS 27.2 (cible 16.4, lien faible), 21 tests (407 au total), tsc, lint. Reste : essai sur un iPhone compatible Apple Intelligence (qualité des réponses en français, temps de réponse) via TestFlight
- [x] **Réglages** (écran dédié, roue dentée du Profil) : compte (déconnexion, suppression), abonnement et achats (Pro, gérer, **restaurer**), niveau, couleur de Puffy, mode clair/sombre, sons, notifications, **nous contacter**, informations légales, outils de test (TestFlight seulement), réinitialisation ; sections en cascade, lignes uniformes — tsc, lint, 415 tests, captures simulateur
- [x] **Documents légaux lus dans l'app**, hors ligne (`legal/[page]`, source `docs/legal/` copiée au build) : CGU/CGV, confidentialité, mentions légales ; liens depuis les Réglages, l'écran Pro, les packs et la création de compte (« En continuant, tu acceptes… ») — 7 tests
- [~] **Pseudo unique** (ligues, amis ; 3 à 20 caractères, majuscules ignorées) : choisi à la fin de l'accueil avec vérification de disponibilité en direct, repris à l'inscription par email, donné au compte à sa création (Apple ou email), modifiable dans le Profil, rappel dans l'onglet Ligue ; migration `0006_unique_pseudo.sql` (index unique, `pseudo_available`, `set_my_pseudo`) ; plus de prénom Apple — tsc, lint, 418 tests ; **reste : exécuter la migration 0006 sur Supabase, tester sur TestFlight**
- [x] Passer du mensuel à l'annuel : bouton « Changer de formule » (abonnements Apple) sur l'écran Pro des abonnés
- [~] **Pseudo modifiable une fois tous les 90 jours** (premier choix libre ; règle rappelée à l'accueil, à l'inscription et dans le Profil ; confirmation avec la date ; « Modifiable à nouveau le … ») et **gains de gemmes divisés par ~3** (≈ 35/jour : leçon 2, sans faute +2, mini-jeu 2, quiz 10, quêtes 4 à 8, coffre 10, trophées 5/10/20/40, plafond 300/jour) — migration `0007_pseudo_90j_gemmes.sql`, tsc, lint, 424 tests ; **reste : exécuter la migration 0007, build 9**
- [~] **Audit de sécurité (05/12/2026, 8 analyses en parallèle)** — corrigé et vérifié (tsc, lint, 433 tests jest, 28 tests serveur, migrations 0001→0008 rejouées dans un Postgres local avec tests d'attaque) :
  - [x] Connexion forcée par lien fabriqué (flux PKCE seul, jetons et token_hash refusés, écran « nouveau mot de passe » réservé au lien de récupération)
  - [x] Contenu payant par lien direct (leçons, quiz, mini-jeux protégés) ; modules ouverts pendant le Pro qui restaient gratuits ; 3 places gratuites aussi côté serveur
  - [x] Gemmes : catalogue serveur du contenu, rejouer = 1 fois par jour, trophées vérifiés, plafonds réduits ; mini-jeux : XP selon le score
  - [x] Parrainage : une personne réelle = un code (empreinte email/Apple), 10 jours max par an pour le parrain, plus de Pro local non vérifié
  - [x] Ligues sans XP futur ; vies au rythme de la recharge ; pseudos latins filtrés (insultes, sosies, noms réservés), course des 90 jours fermée
  - [x] Signaler / bloquer (classement, amis, recherche) ; joueurs bloqués masqués en ligue ; table `reports` (à traiter sous 24 h)
  - [x] Suppression : registre d'achats anonymisé ; purge des comptes non confirmés (7 j), inactifs (3 ans), signalements (1 an)
  - [x] Achats : jamais simulés en production, essai gratuit seulement si éligible, pas de prix factices, Pro retiré à la déconnexion, achats invités retentés jusqu'à livraison, claim-purchases limité à 6/h ; paywall : montant facturé en principal
  - [x] Calcul m03 (réponses négatives) ; recharge de vies homogène ; stores corrompus ; retour sûr ; onboarding non rejouable ; CSP du site ; garde-fou EAS
  - [ ] **Toi** : migration `0008_durcissement_audit.sql`, redéployer `claim-purchases`, réglages du dashboard Supabase (voir le rapport), build 9
  - [ ] Plus tard : XP compté deux fois si la réponse réseau se perd, progression hors ligne effacée si la session expire, remboursement de vies illimitées non répercuté, déblocage depuis les Réglages, délai avant nouvelle demande d'ami, identifiant public distinct de l'UUID (RevenueCat)
- [~] **Compagnon Puffy et social (05/12/2026)** — code vérifié (449 tests, migrations 0010→0012 rejouées), à valider sur iPhone :
  - [x] Profil : cases XP / Série / Leçons / Badges cliquables (feuilles Leçons et Badges, niveau dans la feuille XP)
  - [x] Modules : « Ta sélection » (gratuit), « En cours » et « Maîtrisés » (Pro) ; carte qui se replie correctement
  - [x] Révision : 3 essais par jour, réussis ou non (quitter en cours compte)
  - [x] Trophées : 31 familles × 3 paliers (facile, moyen, difficile) = 93 ; vitrine de 3 trophées
  - [x] Aquarium sobre (fond par thème clair/sombre), 6 poissons + 6 décors en boutique, plein écran ; poissons qui apparaissent et disparaissent au hasard ; bulles
  - [x] Repas du jour (5 gemmes ; offert en option avec Pro), câlins, jeux ; faim : coffre du jour fermé si affamé
  - [x] Question surprise (module en cours, 2/jour, +2 gemmes)
  - [x] 4 évolutions de Puffy par thème (15 / 40 / 70 / 100 % du programme), calculées aussi par le serveur
  - [x] Profil public d'un joueur (classement, amis) ; confidentialité mise à jour
  - [ ] **Toi** : migrations 0010, 0011, 0012 ; nouveau build ; tester sur iPhone
- [~] **2e audit (05/12/2026, 8 analyses)** — corrigé et vérifié (436 tests, migrations 0001→0009 rejouées avec attaques) :
  - [x] Vies achetées jamais perdues à la synchro (régression de la 0008 corrigée) ; XP jamais comptée deux fois ; historique d'XP > 30 j gardé
  - [x] Serveur (0009) : plafond de parrainage incontournable, modules gratuits ni remplaçables ni supprimables, fausse date de révision sans effet, pseudos (chiffres, ø, i/l, faux officiels, « puffy ») sans faux positifs, pas de pseudo réservé sans email confirmé, 5 rejeux/jour et 80 gemmes/jour, dette de gemmes après remboursement, remboursement débité au bon compte, achats sandbox désactivables, ligues (fuseaux, clôture), purge qui épargne les abonnés
  - [x] App : paywall sans fausse erreur, essai jamais annoncé sans le store, messages d'achat « ne rachète pas », lien magique sans création de compte, VoiceOver (verdicts, erreurs, effacer, signaler), claviers, délais max, Face ID retiré, fiche App Store (analyse des achats)
  - [x] Contenu : 3 exercices d'ordre ambigus, arrondis, doublon, n8n, Meta, cookies, coquille ; aucune réponse fausse trouvée sur 2 341 exercices
  - [ ] **Toi** : migration 0009 ; après le lancement : `purchases.accept_sandbox` = 0 + comptes de test dans `sandbox_testers` ; CAPTCHA Supabase Auth ; DMARC pour skalzy.app ; passer le dépôt en privé
  - [ ] Plus tard : contrastes (XP, série, gemmes, rouge en sombre), feuilles de résultat en très grand texte, achats invités confirmés après coup (Demander l'achat), invité qui rejoint un compte existant, gel/réparation/trophées après réponse perdue, identifiant RevenueCat opaque, liens universels, icônes sombre/teintée, obligations légales manquantes dans les cours (médiateur, garantie 2 ans, REP/Triman, CFE/ACRE, GPSR), biais « réponse la plus longue » des QCM
- [~] **Toi** : adhérer au médiateur CM2C ; compléter adresse, SIRET, TVA et dates dans `docs/legal/` ; brancher Brevo (SMTP) dans Supabase — documents complétés et Brevo branché ; restent l'adhésion CM2C et le SIRET
- [ ] Suppression automatique des comptes inactifs depuis 3 ans (annoncée dans la politique de confidentialité)
- [ ] Synchroniser le niveau avec Supabase (colonne `profiles.level` à ajouter ; gardé en local pour l'instant)
- [ ] Widgets iOS (série du jour)

### Phase 4 — Backend & monétisation
- [ ] Supabase : schéma de base (profils, progression, parrainages), sécurité RLS, synchronisation
- [ ] Parrainage validé côté serveur (anti-triche)
- [x] Guide pas à pas Apple + RevenueCat (`docs/apple-revenuecat-setup.md`) et identifiants produits unifiés (`app.skalzy.ios.*`)
- [x] App ID `app.skalzy.ios` créé chez Apple (Sign In with Apple, Push Notifications, In-App Purchase)
- [x] App créée dans App Store Connect (Apple ID de l'app : 6842653521)
- [x] Contrat Paid Apps, compte bancaire et formulaires fiscaux (W-8BEN) : actifs (03/12/2026)
- [~] Conformité DSA (statut de « commerçant » dans l'UE) : en cours de vérification par Apple
- [ ] **Toi** : renommer « skalzy » en « Skalzy » (Informations sur l'app)
- [x] 2 abonnements + 4 consommables créés dans App Store Connect (03/12/2026)
- [x] **Toi** : clé In-App Purchase (.p8) pour RevenueCat
- [x] **Toi** : RevenueCat (entitlement `skalzy_pro`, offering Monthly + Yearly sans Lifetime), puis m'envoyer la clé publique `appl_…` — entitlement `skalzy_pro`, offering default Monthly + Yearly
- [x] Clé RevenueCat Test Store reçue (dans `mobile/.env.local`, hors Git)
- [x] RevenueCat branché (Test Store) : abonnements, packs, restauration, Pro = abonnement OU jours offerts — 116 tests
- [x] Case de renonciation à la rétractation avant achat, texte d'abonnement, liens CGU / confidentialité / mentions légales
- [ ] **Toi** : dans le Test Store RevenueCat, mettre l'annuel à 59,99 € avec 7 jours d'essai (il est à 79,99 $) et créer les 6 packs (5 vies, vies illimitées 24 h et 7 jours, 500 / 1 500 / 4 000 gemmes)
- [ ] Tester les achats dans un build natif (StoreKit réel) puis passer à la clé `appl_…` avant TestFlight
- [x] Webhook RevenueCat → `purchases_ledger` (écrit, testé ; à déployer)

Nouvelle économie (04/12/2026) : gemmes achetables, vies illimitées 24 h / 7 jours, 12 nouvelles tenues :
- [x] Serveur : migration `0003_gem_packs_skins.sql` (webhook qui crédite les packs de gemmes et les retire au remboursement sans passer sous 0, prix des 12 nouvelles tenues dans `game_config`) — tests SQL 0001 + 0002 + 0003 passés sur Postgres 17 (Docker), 15 tests Node des fonctions serveur
- [x] Documents : fiche App Store Connect (section C, textes FR/EN comptés par script), guide Apple + RevenueCat, CGU/CGV (monnaie virtuelle, rétractation), confidentialité
- [x] App : feuille « Tes XP » sans achat (total, objectif, ligue, barèmes) ; packs de vies seulement dans la feuille des vies et « Plus de vies » (5 vies 0,99 €, illimitées 24 h 3,99 €, 7 jours 6,99 €, sans `hearts15`) ; « Garde-robe de Puffy » (16 skins en 4 catégories, aperçu dans le thème, Acheter / Équiper / Retirer, bonus, packs de gemmes 500 / 1 500 / 4 000 avec renonciation) ; crédit local unique par transaction en invité, relecture du serveur sur un compte ; skin visible sur toutes les poses (pose exprimée par une animation, figée avec « Réduire les animations ») ; zéro « énergie » dans `src/` — 378 tests, lint 0, tsc, export iOS OK, captures `docs/screenshots/v15/`
- [x] Vérifier que les prix des 12 tenues de `mobile/src/lib/motivation/shop.ts` sont identiques à ceux de `game_config` (barème ci-dessus, section 5)
- [x] **Toi** : App Store Connect → créer 3 consommables `app.skalzy.ios.gems500` (0,99 €), `gems1500` (2,99 €), `gems4000` (6,99 €) avec noms et descriptions FR/EN et remarques de vérification (`docs/app-store-connect-fiche.md`, section C2)
- [x] **Toi** : App Store Connect → créer `app.skalzy.ios.unlimited24h` (3,99 €) et `app.skalzy.ios.unlimited7d` (6,99 €), « Vies illimitées 24 h » et « Vies illimitées 7 jours » (les anciens `energy24h` / `energy7d`, supprimés, ne sont plus réutilisables chez Apple) (nom de référence + localisations FR/EN)
- [ ] **Toi** : App Store Connect → supprimer « 15 vies » (`app.skalzy.ios.hearts15`)
- [ ] **Toi** : RevenueCat → importer les 3 produits gemmes (consommables, hors entitlement), supprimer `hearts15` s'il a été importé ; mêmes produits et prix dans le Test Store
- [x] **Toi** : Supabase → installer la migration 0003, lancer `supabase/tests/0003_gem_packs_skins.test.sql`, redéployer `revenuecat-webhook` (`docs/supabase-setup.md` › Migration 0003)
- [x] Images 1024 × 1024 des offres (vies illimitées 24 h et 7 jours refaites avec des cœurs, 3 packs de gemmes) dans `assets/app-store/offres/` ; reste la capture de la boutique pour la vérification Apple

Achats faits en invité (04/12/2026) : un pack acheté sans compte doit être livré au compte créé ensuite (règle Apple des consommables) :
- [x] Serveur : migration `0004_anonymous_purchases.sql` (achat d'un id `$RCAnonymousID:…` gardé en attente au registre, livré une seule fois au compte via l'événement `TRANSFER` ou les alias d'un événement ultérieur ; lien appris gardé pour un webhook en retard ; remboursement avant livraison = rien, après = retrait) ; webhook : `TRANSFER` → `apply_revenuecat_transfer` — tests SQL 0001 → 0004 passés sur Postgres 17 (Docker), 20 tests Node des fonctions serveur
- [x] App : relecture du solde serveur 5 s et 20 s après le passage invité → compte — tsc, 378 tests
- [x] **Toi** : Supabase → installer la migration 0004 (après la 0003), lancer `supabase/tests/0004_anonymous_purchases.test.sql`, redéployer `revenuecat-webhook` (`docs/supabase-setup.md` › Migration 0004)
- [~] **Toi** : RevenueCat → webhook avec **tous** les événements (dont `TRANSFER`) ; vérifier en sandbox : achat en invité, création de compte, gemmes reçues — webhook créé, test 200 ; reste la vérification en sandbox sur TestFlight

Achats d'invité réclamés après un compte neuf (04/12/2026) : `Purchases.logIn` relie l'id anonyme au compte **sans webhook**, l'achat restait en attente :
- [x] Serveur : migration `0005_claim_purchases.sql` (RPC `claim_revenuecat_purchases`, service_role seulement, livraison unique via `rc_deliver`, aucun achat rattaché à un autre compte) ; Edge Function `claim-purchases` (UUID lu dans le JWT, API REST RevenueCat v1 `GET /subscribers/{uuid}` avec la clé secrète, croisement `store_transaction_id` = clé du registre ; 401 / 503 / 502) — tests SQL 0001 → 0005 (0005 rejouée) passés sur Postgres 17 (Docker), 8 tests Node de la logique pure
- [x] App : après un `logIn` réussi invité → compte, appel silencieux et non bloquant de `claim-purchases`, puis relecture du solde si des achats sont livrés — tsc, lint 0, 386 tests
- [x] **Toi** : RevenueCat → clé secrète **V1** (lecture « customers »), `supabase secrets set REVENUECAT_SECRET_API_KEY=…`, installer la migration 0005, déployer `claim-purchases`, test sandbox achat invité → compte neuf (`docs/supabase-setup.md` › Migration 0005)
- [x] Écran d'abonnement (paywall) + essai gratuit — interface faite, achats simulés
- [ ] Notifications de rappel de série
- [ ] Analytics

### Phase 5 — Qualité
- [x] Menu « Outils de test » (Pro simulé, nouveau départ, vies, gemmes, accès direct aux mini-jeux) — visible en dev et en TestFlight interne seulement
- [~] **Toi** : compte expo.dev + `eas build` — build simulateur fait et vérifié ; build TestFlight 0.1.0 (3) envoyé à App Store Connect (2026-12-04) ; restent l’installation sur iPhone et les testeurs
- [ ] Tests sur simulateurs et vrais iPhone
- [ ] Accessibilité (VoiceOver, texte dynamique, contraste)
- [ ] Bêta TestFlight avec 20 à 50 testeurs
- [ ] Corrections

### Phase 6 — Lancement
- [x] Brouillons : mentions légales, politique de confidentialité, CGU/CGV (`docs/legal/`) — repères [À COMPLÉTER] à remplir
- [x] Région Supabase : Union européenne (reportée dans les documents légaux)
- [~] **Toi** : compléter adresse, téléphone, SIRET, régime de TVA, médiateur de la consommation ; faire relire par un professionnel — tout est rempli sauf le SIRET (micro-entreprise en cours)
- [x] Révocation du jeton Apple à la suppression du compte
- [ ] Consentement avant analytics (seulement si PostHog est ajouté)
- [x] Publier les documents légaux en ligne (page web) : l'App Store exige une URL de politique de confidentialité — skalzy.app/cgu, /confidentialite, /mentions-legales
- [ ] **Toi** : créer la micro-entreprise (SIRET) avant de vendre, puis compléter adresse + SIRET dans les documents légaux
- [~] Fiche App Store : titre, sous-titre, mots-clés, description, captures, vidéo — sous-titre, captures, en-tête, résultats de recherche, confidentialité faits ; vidéo facultative
- [ ] Build App Store avec le profil `production` (`EXPO_PUBLIC_TEST_TOOLS=0`) : vérifier sur l'iPhone que « Outils de test » n'apparaît **pas** dans le Profil (les builds `testflight` le gardent volontairement)
- [ ] Soumission à la review Apple
- [x] Site **skalzy.app** en ligne (Cloudflare Pages, `site/`) : accueil, programme, captures, tarifs, FAQ, pages légales générées depuis `docs/legal/`, support, parrainage `/r/CODE` ; skalzy.com redirigé (301) — vérifié en ligne le 04/12/2026
- [ ] skalzy.fr : redirection vers skalzy.app quand le domaine est actif dans Cloudflare ; confirmer l'email AFNIC
- [ ] Liste d'attente : formulaire Brevo (double opt-in) à brancher dans `site/config.json`
- [x] Emails de connexion : Brevo (SMTP) + Cloudflare Email Routing (`contact@`, `noreply@skalzy.app`), modèles en français (`supabase/templates/`) — testé
- [x] App Store Connect : URL de confidentialité `https://skalzy.app/confidentialite/`, support `https://skalzy.app/support/`, marketing `https://skalzy.app`
- [ ] Plan de lancement TikTok / Instagram / YouTube / Facebook (comptes créés : instagram.com/app.skalzy, page Facebook Skalzy, chaîne YouTube)

### Phase 7 — Après le lancement
- [ ] Ligues hebdomadaires
- [ ] Nouveaux modules
- [ ] **Version 1.1 : anglais complet** (décidé le 04/12/2026 : lancement en français d'abord) — système de langues (i18n) pour l'interface, 231 leçons traduites **et adaptées** (statuts, fiscalité, devises UK/US à la place de micro-entreprise/SIRET/TVA), documents légaux, fiche App Store, visuels, e-mails, site
- [ ] Version iPad
- [ ] Android (si la demande le justifie)

## 9. Questions encore ouvertes

