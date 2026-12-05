# App Store Connect : tout ce qu'il faut saisir (Skalzy)

Copie-colle les valeurs telles quelles. Les limites de caractères d'Apple sont respectées (vérifiées).
Ce qui reste à compléter plus tard est marqué **⏳**.

---

## A. Groupe d'abonnements

| Champ | Valeur |
|---|---|
| Nom de référence du groupe | `Skalzy` (déjà créé) |
| Localisation **Français** : nom d'affichage | `Skalzy Pro` |
| Localisation **Anglais (US)** : nom d'affichage | `Skalzy Pro` |
| Niveaux | Annuel et mensuel au **même niveau (1)** |

---

## B. Les 2 abonnements

Réglages communs aux deux :

| Champ | Valeur |
|---|---|
| Messages de fidélisation | Laisser vide |
| Image (1024 × 1024) | Annuel : `assets/app-store/offres/pro-annuel.png` · Mensuel : `assets/app-store/offres/pro-mensuel.png` |
| Message de fidélisation (facultatif) | Nom de référence `Fidélisation Skalzy Pro` — textes ci-dessous (section B3) |
| Options d'achat → Disponible dans | **App Store uniquement** |
| Options d'achat → Achats multipostes | **Non autorisés** |
| Catégorie d'imposition | Faire correspondre à l'app parente |
| Disponibilité | Tous les pays ou régions |
| Partage familial | **Désactivé** (un abonnement = une personne) |
| Capture pour la vérification | `docs/screenshots/v2/10-paywall.png` |

### B1. Pro annuel

| Champ | Valeur |
|---|---|
| Nom de référence | `Pro annuel` |
| Identifiant de produit | `app.skalzy.ios.pro.yearly` |
| Durée | 1 an |
| Prix (pays de référence France) | **59,99 €** |
| Offre d'introduction | Tous les pays · **Gratuit** · **1 semaine** · nouveaux abonnés uniquement |
| FR : nom d'affichage | `Skalzy Pro – annuel` |
| FR : description | `Tous les modules, mini-jeux et vies illimitées` (pas de prix ni d'essai : ils varient selon le pays et l'éligibilité) |
| EN : nom d'affichage | `Skalzy Pro – Yearly` |
| EN : description | `All modules, mini-games and unlimited lives` |
| Remarques pour la vérification | Voir ci-dessous |

> Skalzy Pro débloque les 26 modules, tous les mini-jeux et des vies illimitées. L'abonnement annuel inclut un essai gratuit de 7 jours. L'écran d'abonnement s'ouvre depuis l'onglet Profil ou lorsqu'un utilisateur gratuit tente d'ouvrir un 4e module.

### B2. Pro mensuel

| Champ | Valeur |
|---|---|
| Nom de référence | `Pro mensuel` |
| Identifiant de produit | `app.skalzy.ios.pro.monthly` |
| Durée | 1 mois |
| Prix (pays de référence France) | **9,99 €** |
| Offre d'introduction | Aucune |
| FR : nom d'affichage | `Skalzy Pro – mensuel` |
| FR : description | `Tous les modules et des vies illimitées` |
| EN : nom d'affichage | `Skalzy Pro – Monthly` |
| EN : description | `All modules and unlimited lives` |
| Remarques pour la vérification | Voir ci-dessous |

> Skalzy Pro débloque les 26 modules, tous les mini-jeux et des vies illimitées. Abonnement mensuel sans engagement. L'écran d'abonnement s'ouvre depuis l'onglet Profil ou lorsqu'un utilisateur gratuit tente d'ouvrir un 4e module.

### B3. Messages de fidélisation (affichés quand on résilie)

Interdit d'y parler d'offre ou de prix. En-tête : 66 caractères max.

| Abonnement | En-tête | Corps du texte |
|---|---|---|
| Annuel | `Ta série et tes trophées t’attendent 🔥` | `Sans Skalzy Pro, tu perds l’accès aux 26 modules, à tous les mini-jeux et aux vies illimitées. Ta progression vers ton premier business s’arrête ici.` |
| Mensuel | `Ne laisse pas ton business en plan 🚀` | `En résiliant, tu reviens à 3 modules et 5 vies. Plus d’accès à TikTok, Meta Ads, l’IA et aux mini-jeux qui t’aident à passer à l’action.` |

---

## C. Les 6 achats intégrés (type **Consommable**)

Réglages communs : disponibles dans tous les pays · catégorie d'imposition = app parente ·
**Partage familial : non disponible** pour les consommables.

Le pack **15 vies** (`app.skalzy.ios.hearts15`) est **abandonné** : il n'a jamais été soumis à Apple.
Supprime-le dans App Store Connect (Monétisation → Achats intégrés → `15 vies` → Supprimer). Son identifiant ne
pourra plus jamais être réutilisé, c'est sans conséquence.

### C1. Vies (3 packs)

Capture pour la vérification : `docs/screenshots/v5/02-pack-renonciation.png` (⏳ à refaire si l'écran
« Plus de vies » affiche encore les anciens noms ou prix).

Images (1024 × 1024) : `assets/app-store/offres/5-vies.png`, `vies-illimitees-24h.png`, `vies-illimitees-7-jours.png`.

| Nom de référence | Identifiant de produit | Prix | FR : nom | FR : description | EN : nom | EN : description |
|---|---|---|---|---|---|---|
| `5 vies` | `app.skalzy.ios.hearts5` | 0,99 € | `5 vies` | `5 vies pour continuer ta leçon` | `5 lives` | `5 lives to keep learning` |
| `Vies illimitées 24 h` | `app.skalzy.ios.unlimited24h` | **3,99 €** | `Vies illimitées 24 h` | `Aucune vie perdue pendant 24 heures` | `Unlimited lives 24h` | `No lives lost for 24 hours` |
| `Vies illimitées 7 jours` | `app.skalzy.ios.unlimited7d` | **6,99 €** | `Vies illimitées 7 jours` | `Aucune vie perdue pendant 7 jours` | `Unlimited lives 7 days` | `No lives lost for 7 days` |

Pour les 2 packs de vies illimitées déjà créés : change le **prix** (1,99 € → 3,99 € et 4,99 € → 6,99 €), le
**nom de référence** et les **localisations FR et EN**. L'identifiant de produit ne change pas (il ne peut pas
être modifié chez Apple) : `unlimited24h` et `unlimited7d` sont des identifiants techniques, jamais affichés.

Remarques pour la vérification :

- **5 vies**
  > Achat consommable utilisé quand l'utilisateur gratuit n'a plus de vies : l'écran « Plus de vies » propose ce pack. Les 5 vies s'ajoutent au stock. Les vies se rechargent aussi gratuitement (1 toutes les 4 h) et en révisant.
- **Vies illimitées 24 h** et **Vies illimitées 7 jours**
  > Achat consommable proposé sur l'écran « Plus de vies » quand l'utilisateur gratuit n'a plus de vies. Pendant 24 heures (ou 7 jours) à partir de l'achat, les erreurs ne coûtent plus de vie. La durée se décompte en continu et n'est pas renouvelée automatiquement. Les vies se rechargent aussi gratuitement (1 toutes les 4 h) et en révisant.

### C2. Gemmes (3 packs, nouveaux)

Les gemmes sont la monnaie virtuelle de l'app : elles se **gagnent en jouant** (leçons, quêtes, trophées) et
peuvent aussi s'acheter. Elles servent uniquement dans la boutique : tenues de Puffy, gel de série, recharge de vies.

Images (1024 × 1024) : ⏳ à créer, `assets/app-store/offres/gemmes-500.png`, `gemmes-1500.png`, `gemmes-4000.png`.
Capture pour la vérification : ⏳ à prévoir, la boutique avec les 3 packs de gemmes et la case de renonciation
(par exemple `docs/screenshots/v15/boutique-gemmes.png`).

| Nom de référence | Identifiant de produit | Prix | FR : nom | FR : description | EN : nom | EN : description |
|---|---|---|---|---|---|---|
| `500 gemmes` | `app.skalzy.ios.gems500` | 0,99 € | `500 gemmes` | `500 gemmes pour la boutique de Puffy` | `500 gems` | `500 gems for Puffy's shop` |
| `1 500 gemmes` | `app.skalzy.ios.gems1500` | 2,99 € | `1 500 gemmes` | `1 500 gemmes pour tenues et gels de série` | `1,500 gems` | `1,500 gems for outfits and streak freezes` |
| `4 000 gemmes` | `app.skalzy.ios.gems4000` | 6,99 € | `4 000 gemmes` | `4 000 gemmes, le pack le plus généreux` | `4,000 gems` | `4,000 gems, our most generous pack` |

Remarques pour la vérification (les 3) :

> Achat consommable de gemmes, la monnaie virtuelle de Skalzy. Les gemmes se gagnent aussi gratuitement en jouant (leçons, quêtes du jour, trophées). Elles s'utilisent uniquement dans la boutique de l'app : tenues pour la mascotte Puffy, gel de série et recharge de vies. Elles n'ont aucune valeur monétaire et ne peuvent être ni échangées, ni transférées, ni converties en argent. Les gemmes achetées sont créditées sur le compte de l'utilisateur dès l'achat.

### C3. Limites Apple (vérifiées par script)

Nom affiché : 30 caractères max · description : 45 caractères max. Plus longs textes de cette section :
`1 500 gemmes pour tenues et gels de série` (41) et `1,500 gems for outfits and streak freezes` (41).

---

## D. Fiche de l'app (Informations sur l'app + page produit)

| Champ | Valeur |
|---|---|
| Nom | `Skalzy` |
| Sous-titre (30 max) | `Lance ton e-commerce en jouant` |
| Catégorie principale | **Éducation** |
| Catégorie secondaire | **Économie et entreprise** (Business) |
| Droits sur le contenu | « Ne contient pas de contenu tiers » ✅ (le contenu est original) |
| Copyright | `2026 Sagar MIR` |
| URL d'assistance | `https://skalzy.app/support` (sans « / » final : Apple refuse la barre finale) |
| URL marketing (facultatif) | `https://skalzy.app` |
| URL politique de confidentialité | `https://skalzy.app/confidentialite` ✅ saisie |
| URL des choix de confidentialité (facultatif) | `https://skalzy.app/support#supprimer-compte` |
| Email de contact (vérification) | `app.skalzy@gmail.com` |

### Texte promotionnel (170 max, modifiable sans nouvelle version)

```
Lance ton business en ligne, 5 minutes par jour : niche, boutique, TikTok, Meta Ads, IA… 26 modules, des mini-jeux et Puffy pour te motiver !
```

### Mots-clés (100 max, séparés par des virgules, sans espaces)

```
ecommerce,business,dropshipping,marketing,pub,entrepreneur,boutique,vente,ia,formation,startup,cours
```

### Description (4 000 max)

```
Lance ton business en ligne, une leçon de 5 minutes à la fois.

Skalzy, c'est l'appli qui t'apprend l'e-commerce comme un jeu : des leçons courtes, des exercices interactifs, des mini-jeux et Puffy, ta mascotte, pour te motiver chaque jour. Pas besoin de connaissances : on part de zéro et on avance ensemble.

26 MODULES POUR TOUT COMPRENDRE
• Démarrer : statut, budget, outils indispensables
• Trouver ton business : niche, problème/solution, analyse de marché, persona, sourcing
• Construire : site et app no-code, hébergement, paiements, gestion de boutique
• Vendre : marketing digital et organique, publicité, TikTok, Meta Ads, YouTube, personal branding
• IA & automatisation : outils IA, UGC IA, agents IA, automatisation

APPRENDRE EN JOUANT
• Plus de 2 300 exercices : QCM, mises en situation, calculs de marge, de ROAS ou de CPA…
• 78 mini-jeux : simulateurs, tri express, « trouve l'erreur », chrono, assemblage
• Des explications claires après chaque réponse

DEMANDE À PUFFY
• Une question en route ? Puffy cherche la réponse dans tes cours et t'indique la leçon à relire
• Tout se passe sur ton iPhone : ta question n'est envoyée nulle part

RESTER MOTIVÉ
• Série de jours, XP, quêtes du jour et coffres bonus
• Gemmes à gagner en jouant, boutique et 16 tenues pour Puffy
• Ligues hebdomadaires, amis, trophées, statistiques et rappels (que tu règles toi-même)
• 4 thèmes de couleurs et un mode sombre

GRATUIT POUR COMMENCER
Choisis 3 modules gratuitement. Avec Skalzy Pro, débloque les 26 modules, tous les mini-jeux et des vies illimitées. Invite tes amis : tu gagnes 1 jour de Pro par ami inscrit, et ils reçoivent 3 jours offerts.

Achats intégrés facultatifs : packs de vies, vies illimitées 24 h ou 7 jours, et packs de gemmes pour la boutique.

Skalzy Pro : abonnement mensuel ou annuel (7 jours d'essai gratuit sur l'annuel). Le paiement est débité sur ton compte Apple à la confirmation. L'abonnement se renouvelle automatiquement sauf résiliation au moins 24 h avant la fin de la période en cours, depuis les réglages de ton compte Apple.

Le contenu de Skalzy est pédagogique et ne constitue pas un conseil juridique, fiscal ou financier.

Conditions d'utilisation : https://skalzy.app/cgu
Politique de confidentialité : https://skalzy.app/confidentialite
Assistance : https://skalzy.app/support
```

---

## E. Classification par âge (questionnaire)

Réponds **« Aucun »** à toutes les catégories de contenu (violence, contenu sexuel, langage grossier, jeux d'argent
**simulés**, alcool, drogues, horreur, contenu médical…), **Non** à « Accès web non restreint » et **Non** à « Concours ».

Mais Skalzy a du **contenu créé par les utilisateurs** (pseudos publics) et des **fonctions sociales** (ligues,
recherche d'amis, fil des amis) : réponds **Oui** à ces questions, en précisant qu'il y a un **signalement**, un
**blocage**, un **filtre des pseudos** et une modération sous 24 h. Il n'y a **pas de messagerie** (aucun texte libre
échangé entre joueurs). Depuis 2026, ces fonctions imposent au moins **13+**. Comme nos CGU fixent **15 ans minimum**,
choisis la classification la plus proche au-dessus : **16+** (option « âge minimum plus élevé »).

---

## F. Confidentialité de l'app (« étiquettes » App Store)

**Demande à Puffy :** les questions tapées restent sur l'iPhone (recherche locale et modèle d'Apple sur l'appareil) ; elles ne sont ni envoyées ni enregistrées, donc rien à déclarer pour cette fonction.

**Suivi (tracking) : Non.** Aucune donnée n'est utilisée pour du suivi publicitaire ni partagée avec des courtiers.

Données collectées, toutes **liées à l'identité de l'utilisateur**, **non utilisées pour le suivi** :

| Catégorie Apple | Type | Usage déclaré |
|---|---|---|
| Coordonnées | Nom (s'il est partagé via Sign in with Apple) | Fonctionnalités de l'app |
| Coordonnées | Adresse e-mail | Fonctionnalités de l'app |
| Identifiants | Identifiant de l'utilisateur (identifiant de compte, pseudo) | Fonctionnalités de l'app |
| Achats | Historique d'achats | Fonctionnalités de l'app **et** Analyse (exigé par RevenueCat : ses tableaux de bord de ventes) |
| Utilisation | Interaction avec le produit (progression, exercices, XP, ligues) | Fonctionnalités de l'app |

Non collectées : localisation, contacts, santé, données financières (Apple gère le paiement), navigation, diagnostics
(⏳ à cocher si on ajoute plus tard un outil de rapports de plantage ou PostHog).

---

## G. Plus tard, au moment de la soumission

- Captures d'écran iPhone 6,3" (1206 × 2622) : 6 captures brutes prêtes dans `assets/app-store/captures/` (simulateur, heure 9:41) ; version avec titres marketing à faire plus tard.
- Chiffrement : rien à charger, `ITSAppUsesNonExemptEncryption = false` est déjà dans `app.json`.
- Notifications du serveur de l'App Store : URL fournie par RevenueCat (Apps → Skalzy iOS → « Apple Server Notification »), la même en production et en Sandbox.
- Publication : **manuelle** (pour choisir le jour du lancement et prévenir la liste d'attente).
- ⚠️ **Build à soumettre : uniquement un build `eas build --profile production`**. Les builds `testflight` contiennent
  les outils de test (Pro et gemmes simulés) et ne doivent jamais être choisis pour la version publique : vérifie le
  profil dans expo.dev → Builds avant de sélectionner le numéro de build dans App Store Connect.
- ⏳ Compte de démonstration pour Apple (email + mot de passe) dans « Informations de connexion » : un compte
  **qui a déjà un pseudo**, quelques leçons faites et un ami, pour que la ligue et les amis ne soient pas vides.
- Notes pour la vérification (en anglais, à coller dans « Remarques ») :

```
Skalzy teaches e-commerce in short French lessons. No account is required to learn; an account (Sign in with Apple or email) is only needed for leagues, friends and cloud backup.

Demo account (has a nickname, progress and a friend): <email> / <password>

- Account deletion: Profile → gear icon (Settings) → "Supprimer mon compte".
- Subscriptions (Skalzy Pro, monthly / yearly with a 7-day free trial for eligible users) and consumables (lives packs, unlimited lives 24 h / 7 days, gem packs) are sold only through In-App Purchase. "Restaurer mes achats" and "Gérer mon abonnement" are in Settings.
- Before any purchase, the user must tick a checkbox waiving the EU 14-day right of withdrawal for digital content (French consumer law, article L221-28). The purchase button explains this if the box is not ticked: it is not a broken button.
- Referral program: a user can enter a friend's code once and both get a few free days of Pro. It is a free, limited reward; codes are never sold and Pro is otherwise only available through In-App Purchase.
- Gems are a virtual currency with no real-money value, earned by playing or bought as consumables, spent on mascot outfits, streak freezes and life refills.
- User-generated content is limited to nicknames (filtered, unique). Players can report or block anyone from the league, friends list and search; reports are reviewed within 24 hours.
- "Demande à Puffy" answers questions about the lessons with Apple's on-device Foundation Models (iOS 26+, Apple Intelligence); without it, the app falls back to a local search in the lessons. Nothing is sent to a server.
```
