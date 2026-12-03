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
| FR : description | `Tout Skalzy, 7 jours offerts puis 59,99 €/an` |
| EN : nom d'affichage | `Skalzy Pro – Yearly` |
| EN : description | `All of Skalzy, 7 days free then yearly` |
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

## C. Les 4 achats intégrés (type **Consommable**)

Réglages communs : disponibles dans tous les pays · catégorie d'imposition = app parente ·
**Partage familial : non disponible** pour les consommables · capture : `docs/screenshots/v5/02-pack-renonciation.png`.

Images (1024 × 1024) : `assets/app-store/offres/5-vies.png`, `15-vies.png`, `energie-24h.png`, `energie-7-jours.png`.

| Nom de référence | Identifiant de produit | Prix | FR : nom | FR : description | EN : nom | EN : description |
|---|---|---|---|---|---|---|
| `5 vies` | `app.skalzy.ios.hearts5` | 0,99 € | `5 vies` | `5 vies pour continuer ta leçon` | `5 lives` | `5 lives to keep learning` |
| `15 vies` | `app.skalzy.ios.hearts15` | 2,49 € | `15 vies` | `15 vies, le pack malin` | `15 lives` | `15 lives, the smart pack` |
| `Énergie 24 h` | `app.skalzy.ios.energy24h` | 1,99 € | `Énergie 24 h` | `Vies illimitées pendant 24 heures` | `Energy 24h` | `Unlimited lives for 24 hours` |
| `Énergie 7 jours` | `app.skalzy.ios.energy7d` | 4,99 € | `Énergie 7 jours` | `Vies illimitées pendant 7 jours` | `Energy 7 days` | `Unlimited lives for 7 days` |

Remarques pour la vérification (les 4) :

> Achat consommable utilisé quand l'utilisateur gratuit n'a plus de vies : l'écran « Plus de vies » propose ce pack. Les vies se rechargent aussi gratuitement (1 toutes les 4 h) et en révisant.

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
| URL d'assistance | ⏳ `https://skalzy.app/aide` (en attendant le site : une page simple, ex. Notion publique, avec l'email de contact) |
| URL marketing (facultatif) | ⏳ `https://skalzy.app` |
| URL politique de confidentialité | ⏳ `https://skalzy.app/confidentialite` (**obligatoire** avant soumission) |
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

RESTER MOTIVÉ
• Série de jours, XP, quêtes du jour et coffres bonus
• Gemmes, boutique et tenues pour Puffy
• Trophées, statistiques et rappels (que tu règles toi-même)
• 4 thèmes de couleurs et un mode sombre

GRATUIT POUR COMMENCER
Choisis 3 modules gratuitement. Avec Skalzy Pro, débloque les 26 modules, tous les mini-jeux et des vies illimitées. Invite tes amis : tu gagnes 1 jour de Pro par ami inscrit, et ils reçoivent 3 jours offerts.

Skalzy Pro : abonnement mensuel ou annuel (7 jours d'essai gratuit sur l'annuel). Le paiement est débité sur ton compte Apple à la confirmation. L'abonnement se renouvelle automatiquement sauf résiliation au moins 24 h avant la fin de la période en cours, depuis les réglages de ton compte Apple.

Le contenu de Skalzy est pédagogique et ne constitue pas un conseil juridique, fiscal ou financier.

Conditions d'utilisation : https://skalzy.app/cgu
Politique de confidentialité : https://skalzy.app/confidentialite
```

---

## E. Classification par âge (questionnaire)

Réponds **« Aucun »** à toutes les catégories de contenu (violence, contenu sexuel, langage grossier, jeux d'argent
**simulés**, alcool, drogues, horreur, contenu médical…), **Non** à « Accès web non restreint » et
**Non** à « Concours ». Résultat attendu : **4+** (Apple), ce qui est compatible avec nos CGU (15 ans minimum pour
créer un compte, accord parental pour les achats des mineurs).

---

## F. Confidentialité de l'app (« étiquettes » App Store)

**Suivi (tracking) : Non.** Aucune donnée n'est utilisée pour du suivi publicitaire ni partagée avec des courtiers.

Données collectées, toutes **liées à l'identité de l'utilisateur**, **non utilisées pour le suivi** :

| Catégorie Apple | Type | Usage déclaré |
|---|---|---|
| Coordonnées | Adresse e-mail | Fonctionnalités de l'app |
| Identifiants | Identifiant utilisateur | Fonctionnalités de l'app |
| Achats | Historique des achats | Fonctionnalités de l'app |
| Utilisation | Interaction avec le produit (progression, exercices, XP) | Fonctionnalités de l'app |
| Contenu utilisateur | Autre contenu (pseudo) | Fonctionnalités de l'app |

Non collectées : localisation, contacts, santé, données financières (Apple gère le paiement), navigation, diagnostics
(⏳ à cocher si on ajoute plus tard un outil de rapports de plantage ou PostHog).

---

## G. Plus tard, au moment de la soumission

- ⏳ Captures d'écran iPhone 6,9" (1320 × 2868) : au moins 3, idéalement 6 à 10.
- ⏳ Compte de démonstration pour Apple (email + mot de passe) dans « Informations de connexion ».
- ⏳ Notes pour la vérification de l'app : expliquer le parcours, le Pro, et où trouver la suppression de compte
  (Profil → Compte → Supprimer mon compte).
