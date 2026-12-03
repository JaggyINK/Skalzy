# Relecture qualité — parcours « Vendre » (2/2) : m19 à m22

Relecture faite le 3 décembre 2026. Pour chaque exercice (leçons + quiz final), j'ai vérifié : la réponse marquée, l'explication, les calculs refaits à la main, l'ordre et les paires, les faits, l'orthographe et les doublons.

**Bilan général :** aucune réponse QCM désalignée (`choices[answer]` est cohérent avec l'explication partout). Aucune erreur dans les `calc` : tous les CTR, CPC, CPM, CPA, ROAS, fréquences, RPM et marges sont justes, avec des tolérances raisonnables. Le principal défaut vient des exercices `order` : plusieurs mettent en séquence des étapes interchangeables, donc l'apprenant peut être compté faux sur un ordre tout aussi défendable. Je les ai corrigés en fusionnant les étapes interchangeables ou en les remplaçant par des étapes dont l'ordre ne se discute pas.

`node scripts/validate-content.mjs <id>` → ✅ pour les 4 modules après correction.

## m19-tiktok — 6 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m19-l06-e04 | Calc quasi identique à m19-l03-e08 (même calcul, même résultat de 40 %) | Nouvelles données : 30 s / 9 s → **30 %** (explication mise à jour) |
| m19-l05-e04 | « ça fait pas pro » (négation incomplète) | « ça ne fait pas pro » |
| m19-l06 (carte example) | « Karim retourne la même vidéo » : ambigu (retourner ≠ re-tourner) | « Karim garde la même vidéo et tourne juste un nouveau début » |
| m19-l04-e08 | Order : « vérifier la niche » et « vérifier le son » sont interchangeables | Les deux vérifications fusionnées en une étape (4 items) |
| m19-l02-e06 | Order : photo/nom et bio interchangeables | Fusion en « Soigner le profil : photo, nom, bio » (4 items) |
| m19-l09-e09 | Order : « installer le pixel » et « calculer le CPA max » interchangeables | Fusion en une étape (4 items) |

## m20-meta-ads — 5 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m20-l03-e07 | Order : « régler l'ensemble » puis « choisir l'événement d'optimisation ». Les deux se font au niveau de l'ensemble, et dans l'interface l'événement est souvent choisi en premier | Fusion en une étape ensemble (4 items) |
| m20-l05-e09 | Order froid → chaud : « audience large » et « audience similaire » sont toutes deux froides, leur ordre est arbitraire | Item « similaire » retiré (4 items) |
| m20-l01-e04 | Order : ajouter la Page / relier Instagram / créer le compte pub sont interchangeables | Page + Instagram fusionnés (4 items) |
| m20-l06-e09 | Order : « vérifier le pixel » et « préparer les créas » interchangeables | Fusion (4 items) |
| m20-l11-e04 | Order incohérent : « corriger » puis « demander un nouvel examen si c'est une erreur » (si c'est une erreur, on ne corrige pas) | Une seule étape : « corriger (ou demander un nouvel examen si c'est une erreur) » + explication ajustée |

## m21-youtube — 8 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m21-l03-e01 | Match avec des valeurs en double à droite (2 × « Short », 2 × « Vidéo longue ») : appariement ambigu | Réécrit avec 3 paires uniques basées sur l'exemple de Marie + explication |
| m21-l06-e03 | Order : « Relances » placées après « Contenu en étapes », alors qu'elles se font pendant | Items revus : accroche > promesse > étapes avec relances > appel à l'action > écran de fin |
| m21-l07-e07 | Order : chapitres et sous-titres interchangeables | Sous-titres retirés de la séquence (mentionnés dans l'explication) |
| m21-l02-e02 | Order : photo/bannière/description/liens interchangeables | Habillage fusionné, puis vidéos publiées et bande-annonce mise en avant (5 items) |
| m21-l05-e09 | Order : « bénéfice » et « curiosité/chiffre » interchangeables | Fusion (3 items) |
| m21-l09-e06 | Order : objectif/audience et budget interchangeables (dans Google Ads, le budget vient même avant l'audience) | Fusion (4 items) |
| m21-l08-e03 | Paire « Produits propres = Tu vends ta boutique… » : sens erroné (vendre la boutique elle-même) | « Tu vends tes produits ou ta formation » |
| m21-l09 (carte tip) | Délai du bouton « Passer » (5 s) présenté comme certain | « dans les toutes premières secondes… (souvent après environ 5 s) » + ajout dans `toVerify` |

## m22-personal-branding — 5 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m22-l01-e06 | Match : « Confiance » et « Crédibilité » sont presque synonymes, leurs effets s'échangent | « Crédibilité » remplacé par « Personnalité unique = Ton business devient difficile à copier » + explication |
| m22-l04-e01 | Match « Profil → plateforme » : la paire Newsletter avait pour gauche un objectif, pas un profil | « Coach qui veut joindre ses clients sans algorithme » |
| m22-l06-e08 | Order : « renvoyer vers le pilier » se fait dans les posts, pas après leur programmation | Renvoi intégré à l'étape d'adaptation ; nouvelle dernière étape : analyser les posts |
| m22-l05-e07 | Order : couleurs/polices et photo de profil interchangeables | Fusion (4 items) |
| m22-l04-e03 | Possible contradiction avec m19-l08-e07 (TikTok : engagement calculé sur les vues, pas les abonnés) | Explication nuancée : d'autres formules existent (vues, portée), garder la même pour comparer |

## Points relus sans correction (à noter)

- Les `calc` qui reprennent les chiffres d'une carte d'exemple (m22-l08-e01 / Margaux, m21-l06-e01) sont gardés : c'est de l'application directe, pas un doublon d'exercice.
- Quiz finaux : certains reprennent un exercice de leçon (m21-q07 ≈ l06-e03, m22-q09 ≈ l07-e07). C'est normal, le quiz révise le module.
- m19-q07 : la règle de coupe s'exprime en multiple de la **marge** (54 € = 3 × 18 €). C'est cohérent avec m19-l09, où marge = CPA maximal.

## Points `toVerify` consolidés

### m19-tiktok
- Types de comptes TikTok (personnel / professionnel) et fonctionnalités associées (statistiques, lien en bio, outils business)
- Restrictions de musique pour les comptes professionnels (bibliothèque de sons commerciaux)
- Conditions d'accès au lien cliquable en bio
- Pays où TikTok Shop est disponible, conditions d'inscription vendeur, taux de commission par pays et catégorie (8 % et 10 % utilisés comme hypothèses)
- Exigences de performance vendeur TikTok Shop (délais d'expédition, taux d'annulation, sanctions)
- Disponibilité de CapCut selon les pays et répartition fonctions gratuites / payantes (sous-titres automatiques, modèles)
- Noms des objectifs et des menus dans TikTok Ads Manager, budgets minimums par campagne et groupe d'annonces
- Nom et fonctionnement du pixel TikTok / API d'événements et intégrations e-commerce
- Fonctionnement et modalités d'autorisation des Spark Ads (codes d'autorisation, durée, attribution des interactions)
- Conditions d'accès au LIVE et au LIVE shopping (âge, nombre d'abonnés, pays)
- Cadre légal de l'influence commerciale en France et outils de mention de partenariat sur TikTok

### m20-meta-ads
- Nom actuel de l'outil de gestion (portefeuille business / Business Manager / Meta Business Suite) et procédure d'ajout de personnes et de rôles
- Règles de dépassement du budget quotidien (dépense journalière pouvant dépasser la moyenne, plafond hebdomadaire)
- Fonctionnement de l'API de conversions, déduplication (identifiant d'événement) et nom de l'outil de test des événements
- Intégrations e-commerce officielles de Meta (Shopify et autres) et ce qu'elles installent
- Noms et liste des objectifs de campagne (Notoriété, Trafic, Interactions, Prospects, Promotion d'app, Ventes)
- Seuil de sortie de la phase d'apprentissage (repère d'environ 50 conversions par semaine et par ensemble)
- Nom de l'option de budget au niveau campagne (Advantage campaign budget, ex-CBO)
- Gamme Advantage+ : noms des campagnes automatisées, options disponibles, paramétrage des clients existants
- Options de ciblage détaillé disponibles et restrictions récentes, fonctionnement des audiences similaires et personnalisées
- Formats et ratios recommandés par placement (9:16, 4:5, 1:1) et limites de texte
- Fenêtres d'attribution par défaut et colonnes disponibles dans le gestionnaire de publicités
- Outil de test A/B de Meta : nom et fonctionnement
- Standards publicitaires : produits interdits et restreints (compléments, minceur, alcool…), règle sur les attributs personnels, catégories spéciales
- Procédure de demande d'examen et de restauration d'un compte publicitaire restreint

### m21-youtube
- Seuils d'accès au Programme Partenaire YouTube (abonnés, heures de visionnage, vues de Shorts) et paliers intermédiaires
- Part des revenus publicitaires reversée aux créateurs (vidéos longues et Shorts)
- Durée maximale actuelle d'un Short
- Disponibilité et nom de l'outil de test A/B de miniatures dans YouTube Studio
- Limites de caractères du titre, de la description et des tags
- Rôle actuel des tags selon la documentation YouTube
- Options de personnalisation de chaîne (bande-annonce, liens, bannière)
- Formats d'annonces vidéo disponibles dans Google Ads et leur mode de facturation (CPV, etc.)
- Option de déclaration des partenariats rémunérés sur YouTube et obligations légales en France
- Ordres de grandeur de RPM et CPV utilisés dans les exemples
- Délai avant le bouton « Passer » sur les annonces vidéo désactivables (environ 5 secondes) *(ajouté lors de cette relecture)*

### m22-personal-branding
- Obligations légales françaises sur l'influence commerciale (mentions « publicité » / « collaboration commerciale », produits interdits ou encadrés)
- Règles des plateformes pour déclarer un contenu sponsorisé
- Formules de calcul du taux d'engagement utilisées par chaque plateforme
- Profil d'audience typique de chaque plateforme (LinkedIn, Instagram, TikTok, YouTube)
- Règles encadrant les avis clients en ligne (faux avis, sollicitation, modération)
- Ordres de grandeur des taux de conversion utilisés dans les exemples
