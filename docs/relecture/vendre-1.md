# Relecture qualité : parcours « Vendre », partie 1 (m15 à m18)

Relecture du 2026-12-03. Pour chaque exercice (leçons et quiz final) : réponse marquée, explication, calculs (refaits), ordre des `items`, paires `match`, faits datés, cohérence des définitions entre modules, ton et doublons.

**Bilan** : aucun `answer` désaligné avec le texte, aucun calcul faux. Toutes les réponses marquées sont correctes. Les corrections portent sur des incohérences, des ambiguïtés et des doublons. Le validateur reste ✅ sur les 4 modules.

**Définitions des métriques vérifiées entre modules** : CTR = clics ÷ impressions, CPC = dépense ÷ clics, CPM = dépense ÷ impressions × 1 000, CPA = dépense ÷ ventes, CAC = dépenses marketing ÷ nouveaux clients, ROAS = CA ÷ dépense pub, ROAS de seuil = prix ÷ marge avant pub (soit 1 ÷ taux de marge, comme dans l'astuce de m15-l08). Elles sont cohérentes. Seul le libellé du taux de conversion a été harmonisé (voir m18).

## m15-bases-marketing (2 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| m15-l01-e07 | Mauvaises réponses absurdes (« signe astrologique », « nombre de ses cousins »), contraire à la règle des distracteurs plausibles | Remplacées par « Son nombre d'abonnés sur Instagram », « Sa date de naissance exacte », « Le modèle de son téléphone » |
| m15-l06-e07 | Prompt ambigu (« De combien de pourcents… fait-elle mieux ») : on peut répondre +1,5 point de taux de clic au lieu de +50 % en relatif. Formulation maladroite | « De combien de % la version B a-t-elle augmenté le nombre de clics par rapport à la A ? » (réponse 50 inchangée) |

## m16-marketing-digital (3 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| m16-l04-e05 | « Quel pourcentage des spectateurs a cliqué ? » alors que les données sont des vues, pas des personnes uniques | « Quel est le taux de clic (clics ÷ vues) ? » |
| m16-q06 | « Ton produit coûte 40 € et te laisse 15 € de marge » : on peut lire 40 € comme un coût d'achat | « Ton produit se vend 40 €… » |
| m16-q08 | Doublon quasi identique de m16-l08-e03 (même ordre froid → chaud avec les mêmes 4 étapes reformulées) | Remplacé par un `order` sur le fonctionnement du retargeting : visite avec consentement > pixel > audience > pub de rappel > retour et commande. La notion de retargeting reste couverte |

## m17-marketing-organique (2 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| Carte « La pyramide de Jade » (m17-l09) | La carte dit « 1 journée de tournage = 10 contenus », alors que m17-l09-e02 attend 11 (la vidéo d'origine + 10 déclinaisons) | « = 11 contenus (la vidéo + 10 déclinaisons) » |
| m17-q04 (contexte + réponse + explication) | Doublon quasi identique de m17-l04-e04 (même calcul, même réponse 35 %) | 5 600 remplacé par **4 800** personnes, réponse **30 %**, explication recalculée |

## m18-marketing-ads (3 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| Carte « Deux grandes logiques » (m18-l02) | Pinterest est classé en pub d'interruption, alors que la même leçon et m16-l04-e07 le présentent comme un moteur d'idées et de recherche | Pinterest est retiré de la liste interruption : « YouTube et Pinterest, où l'on cherche aussi des idées, sont entre les deux » |
| m18-l04-e06 | Ordre « Ciblage large > Audience similaire > … » discutable : une lookalike reste une audience froide, pas plus chaude que le large. Ce n'est donc pas le seul ordre défendable | Items : « Ciblage large : des inconnus » > « vu 50 % de ta vidéo » > « visité une fiche produit » > « ajouté au panier » |
| m18-l07-e05 | Formule « Ventes ÷ clics × 100 » différente de celle de m15 (« Ventes ÷ visiteurs ») | « Ventes ÷ visites (clics) × 100 », en accord avec la carte m18-l07 et m15 |

## Remarques non corrigées (à arbitrer)

- **Paires `match` avec une même réponse à droite** (ex. m16-l01-e02 : 2 × « Gagné » ; m17-l01-e02 : 2 × « Payant », 2 × « Organique » ; m18-l08-e05 : 2 × « Horizontal »). C'est fréquent dans tout le contenu (16 exercices). L'app doit valider les paires **par texte** et non par index, sinon une bonne réponse pourrait être comptée fausse.
- Les quiz finaux reprennent naturellement les notions des leçons, avec d'autres chiffres (ex. m18-q04/q05 et m18-l06, m17-q08 et m17-l07-e02). Ils ont été jugés acceptables.

## Points `toVerify` consolidés

**m15**
- Recherche d'antériorité et dépôt de marque (INPI en France, EUIPO pour l'UE) : procédures et coûts
- Règles sur les pratiques commerciales trompeuses (fausse rareté, faux comptes à rebours, faux avis)
- Réglementation des prix barrés et des annonces de réduction (prix de référence)
- Règles RGPD pour la collecte d'emails via un cadeau (lead magnet)

**m16**
- Délai typique des résultats en SEO (« plusieurs mois ») et pratiques sanctionnées par Google
- Fonctionnement des enchères Google Ads (qualité de l'annonce et de la page) et paiement au clic
- Usages et publics des réseaux sociaux (TikTok, Instagram, Pinterest, Facebook, LinkedIn, YouTube)
- Règles CNIL/RGPD sur l'email marketing B2C : consentement préalable et lien de désinscription
- Fiabilité du taux d'ouverture des emails (protections de la vie privée des messageries)
- Loi française sur l'influence commerciale (mention « publicité » / « collaboration commerciale », produits interdits)
- Consentement aux cookies et limites du suivi selon navigateurs et mobiles (impact sur le retargeting)
- Modèles d'attribution disponibles dans les outils d'analyse et les régies

**m17**
- Formats mis en avant par chaque plateforme et leurs limites actuelles (durée, nombre de slides)
- Signaux pris en compte par les algorithmes (principes généraux, poids variables)
- Traitement des vidéos portant le filigrane d'une autre application
- Ordre de grandeur du coût pour 1 000 vues en pub (8 €, exemple fictif)
- Droit à l'image et réutilisation commerciale des contenus de clients (UGC)

**m18**
- Noms et liste actuels des objectifs de campagne (Meta, TikTok, Google…)
- Options de ciblage (intérêts, audiences similaires, ciblage large automatisé) et évolutions liées à la confidentialité
- Profils d'audience des régies (Meta, TikTok, Google, YouTube, Pinterest, Snapchat), y compris la place de Pinterest et YouTube entre interruption et intention
- Repères de budget de test (1 à 2 × CPA cible par variante) et de scaling (+20 % par palier) : pratiques courantes, pas des règles officielles
- Existence et durée d'une phase d'apprentissage selon les régies
- Différences actuelles entre le bouton « Booster » et le gestionnaire de publicités
- Hausse saisonnière des CPM (Black Friday, Noël) : principe général, sans chiffre

## Validateur

`node scripts/validate-content.mjs <id>` après corrections : ✅ m15 (82 exercices), ✅ m16 (91), ✅ m17 (91), ✅ m18 (100).
