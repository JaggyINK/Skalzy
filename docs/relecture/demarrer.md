# Relecture qualité — parcours « Démarrer » (m01 → m04)

Relecture de décembre 2026. Pour chaque exercice, on a vérifié : la bonne réponse (`answer`), l'explication, les calculs `calc` (tous refaits) et leur `tolerance`, l'ordre des `order`, les paires des `match`, les faits, l'orthographe et le ton.

Aucun désalignement `answer` / texte des choix n'a été trouvé après le mélange des QCM : toutes les réponses marquées sont correctes. Tous les calculs sont justes.

Le validateur (`node scripts/validate-content.mjs <id>`) est ✅ pour les 4 modules après corrections.

## m01-bienvenue (5 corrections)

| Exercice / carte | Problème | Correction |
|---|---|---|
| m01-l02, carte « Les modèles sans colis » | Accord : « Créé une fois, vendu à l'infini » (le sujet est au pluriel) | « Créés une fois, vendus à l'infini » |
| m01-l06, carte « Un objectif SMART » | A (« réaliste pour toi ») et R (« réaliste ») disaient la même chose | A = « à ta portée, mais motivant » |
| m01-l02-e02 | « Vendre » est inexact pour l'affiliation (c'est l'autre marque qui vend) | Prompt : « gagner de l'argent sans créer ni stocker aucun produit » |
| m01-l04-e04 | Phrase sans verbe (« Quel pourcentage de personnes intéressées ? ») | « Quel est le pourcentage de personnes intéressées ? » |
| m01-q04 | Doublon presque identique de m01-l04-e01 (même consigne, mêmes étapes) | Remplacé par un `order` sur l'histoire de Léa (idée → validation → produit → boutique → TikTok → vente) |

## m02-prerequis (8 corrections)

| Exercice / carte | Problème | Correction |
|---|---|---|
| m02-l01-e05 | Contradiction avec la carte : la V1 de Nora y fait **0 vente** et la V2 **4**, l'exercice disait 2 et 8 | L'exemple passe à Jade (versions A/B), réponse 4 inchangée |
| m02-l06-e08 | `order` ambigu : mentions légales, CGV et politique de confidentialité n'ont pas d'ordre logique entre elles | Nouvelle suite avec un vrai ordre : déclarer → SIRET → mentions légales avec le SIRET → ouverture |
| m02-l08-e06 | `match` avec 3 fois « Dépense » à droite : les paires ne se distinguent pas | Catégories distinctes : CA / Coût des produits / Dépense marketing / Frais fixe |
| m02-q07 | Inexact : pour des clients existants, une exception (« soft opt-in », produits analogues) existe ; « recueillir le consentement » n'est donc pas toujours la seule règle | Choix et explication reformulés (consentement en général, au minimum info + droit de refuser + désabonnement) |
| m02-l06-e05 | L'explication attribuait la règle de prospection au seul RGPD | « règles RGPD et CNIL », « en général » |
| m02-l07-e05 | « C'est là qu'on dépose le capital » : pas systématique (notaire, Caisse des dépôts possibles) | « C'est souvent là… » |
| m02-l09-e03 | Contradiction avec la carte « studio à 20 € » (fenêtre + papier) | Le contexte présente l'achat comme un ajout pour photographier le soir |
| m02-q01 | Doublon presque identique de m02-l01-e01 (même boucle, même consigne) | `order` appliqué au test de Nora (hypothèse → vidéo → comparaison → pack) |

## m03-budget (5 corrections)

| Exercice / carte | Problème | Correction |
|---|---|---|
| m03-l02-e05 | `match` avec des valeurs en double à droite (2 × « Petit budget », 2 × « Budget confortable ») | 4 descriptions distinctes (temps / avance d'argent / apprendre vite / pas de stock) |
| m03-l05-e02 | `match` avec des valeurs en double (2 × « Charge fixe », 2 × « Charge variable ») | Paires distinctes : charge fixe, charge variable, marge par vente, seuil de rentabilité |
| m03-l08, carte « Le test de Noé » | 105 ÷ 9 = 11,67, pas 11,70 (contredit m03-l08-e07) | « CAC ≈ 11,67 € » |
| m03-l08-e03 | Orthographe : « on retest » | « on reteste » |
| m03-q09 | Doublon presque identique de m03-l07-e09 (même question, même bonne réponse « retours ») | Remplacé par un QCM de calcul : commission 15 % + livraison offerte = 11 € |

## m04-outils-indispensables (2 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| m04-l03-e09 | Inexact : le pixel (sur ton site) ne voit pas l'affichage de la pub, c'est la plateforme qui le voit | Consigne : « parcours d'un client venu d'une pub » ; l'explication sépare la plateforme et le pixel |
| m04-q08 | Doublon presque identique de m04-l08-e07 (méthode pour ajouter un outil à sa stack) | `order` transversal : accroches IA → vérification → visuel Canva → stats |

## Points `toVerify` (consolidés)

Aucun nouveau point daté n'a été ajouté par la relecture. Les listes existantes couvrent les sujets touchés (consentement email, commissions d'exemple).

**m01-bienvenue**
- Fonctionnement de l'app (XP par leçon, perte d'une vie par erreur, remise à zéro de la série, quiz requis pour le badge) à aligner sur le comportement réel de Skalzy
- Liste des 5 parcours et nombre de leçons par module à garder cohérents avec `curriculum.json` (⚠️ `curriculum.json` prévoit 5 leçons pour m01, le module en a 6 et m01-l03-e04 calcule sur 6 leçons)
- Exemples de marketplaces (Amazon, Etsy, Vinted) et boutiques intégrées aux réseaux sociaux
- Commission d'affiliation de 5 % : ordre de grandeur indicatif

**m02-prerequis**
- Plafonds de CA et taux de cotisations de la micro-entreprise (urssaf.fr) ; le taux de 12 % est fictif
- Seuils de la franchise en base de TVA (impots.gouv.fr) et validité de la mention « art. 293 B du CGI »
- Inscription gratuite via le guichet unique (formalites.entreprises.gouv.fr)
- Seuil et conditions du compte bancaire dédié en micro-entreprise (service-public.fr)
- Droit de rétractation de 14 jours et ses exceptions (service-public.fr / economie.gouv.fr)
- Consentement pour la prospection email (y compris l'exception pour les clients existants) et les cookies (cnil.fr)
- EURL (gérant TNS) / SASU (président assimilé salarié) : à faire relire par un expert-comptable
- Prix indicatifs du petit matériel photo

**m03-budget**
- Tarifs des plateformes de boutique, noms de domaine et outils (≈ 30 €/mois, ≈ 12 €/an)
- Frais de paiement (2 % + 0,25 €) et commission marketplace (15 %, aussi utilisée dans m03-q09) présentés comme fictifs
- Repère de coefficient multiplicateur de 2,5 à 3
- Repères de test pub (durée, budget quotidien stable) et budgets minimums des plateformes
- Délais de versement des plateformes et marketplaces
- Droit de rétractation (m03-l07-e06)

**m04-outils-indispensables**
- Tarifs, essais gratuits et frais de transaction de Shopify, Wix, Squarespace et des hébergeurs WordPress
- Limites des offres gratuites de Canva, CapCut, Trello, Notion, Klaviyo, Brevo, Mailchimp, Omnisend
- Usage commercial des musiques et visuels intégrés à CapCut et Canva
- Noms et disponibilité des bibliothèques publicitaires (Meta Ad Library, TikTok Creative Center)
- Règles européennes de consentement cookies et emailing (RGPD, ePrivacy, CNIL)
- Nom de Brevo (ex-Sendinblue) et version actuelle de Google Analytics
- Conservation des données par les IA généralistes (ChatGPT, Claude, Gemini) en version gratuite
