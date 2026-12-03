# Relecture qualité : parcours « Trouver » (m05 à m09)

Relecture faite en décembre 2026. Pour chaque exercice (leçons et quiz), j'ai vérifié :

- la réponse marquée ;
- l'explication ;
- les calculs refaits à la main et leur tolérance ;
- l'ordre des `order` et les paires des `match` ;
- les faits et la cohérence entre modules ;
- l'orthographe, le ton et les doublons.

**Alignement `answer` / choix** : je n'ai trouvé aucun désalignement dans les 5 modules, y compris m08 et m09, que j'ai relus choix par choix. Chaque `answer` pointe vers le bon choix, et chaque explication justifie ce choix. Tous les calculs `calc` sont justes, avec une tolérance raisonnable.

Validateur après corrections : `node scripts/validate-content.mjs` → ✅ 5/5 modules valides (44 leçons, 440 exercices).

## m05-choisir-sa-niche (1 correction)

| Exercice | Problème | Correction |
|---|---|---|
| m05-q10 | Ce vrai/faux était quasi identique à m05-l06-e01 (« niche sans concurrent = mine d'or »). | J'ai remplacé l'énoncé par « Une niche où il y a déjà beaucoup de concurrents est forcément à éviter » (réponse : faux) et réécrit l'explication sur l'angle. |

## m06-probleme-solution (1 correction)

| Exercice | Problème | Correction |
|---|---|---|
| m06-q05 | Faute dans le choix « Attendre 2 ans de réfléchir ». | Le choix devient « Réfléchir encore 2 ans avant de commander ». |

## m07-analyse-de-marche (2 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| m07-l01-e06 | Formule incorrecte : « bougies parfumées pour chats-friendly ». | Nouvelle formule : « bougies parfumées pensées pour les foyers avec chats, sans huiles essentielles toxiques pour eux ». |
| m07-l08 (carte « Trois courbes ») | Le jouet s'appelle « fidget spinner » ici et « hand spinner » dans m05-l03. | J'ai harmonisé sur « hand spinner ». |

## m08-persona (1 correction)

| Exercice | Problème | Correction |
|---|---|---|
| m08-q06 | Doublon exact de m08-l05-e01 (mêmes 5 étapes du parcours d'achat). | J'ai remplacé l'exercice par un `order` concret : le parcours de Léo, qui achète une gourde, en 5 étapes. |

## m09-sourcing (5 corrections)

| Exercice | Problème | Correction |
|---|---|---|
| m09-l02 (carte « Les grandes pistes ») | La carte affirmait « Alibaba : interface en anglais », alors que la plateforme existe en plusieurs langues. | Nouvelle formule : « pensée pour les acheteurs étrangers ». |
| m09-l02-e01 | Même affirmation dans la paire « Alibaba = Plateforme B2B internationale en anglais ». | La paire devient « Plateforme B2B internationale, ouverte aux acheteurs étrangers ». |
| m09-l08 (carte « Le coût de revient complet ») | La carte disait seulement qu'une entreprise assujettie « peut récupérer » la TVA à l'import. Elle ne disait pas qu'en **franchise en base** (cas fréquent des débutants, vu en m02), cette TVA n'est pas récupérable. | La carte précise maintenant que la TVA à l'import est récupérable si tu factures la TVA, et qu'en franchise en base elle fait partie de ton coût. |
| m09-l08-e04, m09-l08-e05 (explications) | Les explications disaient « elle doit l'avancer » et « à avancer ». En France, l'autoliquidation de la TVA à l'import s'applique en général aux entreprises redevables, qui n'avancent donc pas cette TVA. Le cas de la franchise en base n'était pas cité. | J'ai réécrit les deux explications : autoliquidation en général, et TVA non récupérable en franchise en base. Les réponses (vrai, 264 €) ne changent pas. |
| m09-q09 | La question « au plus tard » contredisait la réponse « pour avoir de la marge ». | La question devient « Vers quand passer commande ? ». |

## Remarque pour l'équipe app (aucune modification faite)

Plusieurs exercices `match` de classement ont **la même valeur à droite** dans plusieurs paires :

- m05-l03-e03 ;
- m06-l02-e08 et m06-l08-e06 ;
- m07-l04-e02 ;
- m08-l02-e01 et m08-q02 ;
- m09-l06-e01.

Exemple : « Evergreen » apparaît 2 fois. Le schéma l'autorise. Mais l'app doit noter ces exercices **par texte** et non par index, sinon une bonne réponse inversée sera comptée fausse.

## Points `toVerify` consolidés

Je n'ai pas modifié les listes `toVerify` des modules : elles couvrent déjà les points datés relevés. La correction TVA de m09 entre dans le point « Règles de TVA à l'import (… autoliquidation …) ».

**m05 (niche)**
- Fonctionnement et échelle de Google Trends (indice relatif 0-100, réglages pays et période).
- Obligations réglementaires en France et dans l'UE pour les cosmétiques, compléments alimentaires, jouets, produits pour bébés et l'électronique (normes, étiquetage, responsable légal).
- Encadrement des allégations de santé dans les descriptions produits.
- Ordre de grandeur du nombre de chiens en France (8 millions, présenté comme exemple).

**m06 (problème / solution)**
- Obligations légales en France et dans l'UE pour la pré-vente (délais de livraison, droit de rétractation, remboursement).
- Encadrement des allégations de performance et des pratiques commerciales trompeuses.
- Repère des 40 % de clients « très déçus » (test de Sean Ellis), à garder présenté comme un simple indicateur.
- Règles d'étiquetage des produits alimentaires vendus en petite série (exemple des thés en MVP).

**m07 (analyse de marché)**
- Bibliothèques publicitaires Meta et TikTok : pays couverts, filtres, date de début, données de dépenses.
- Fonctionnement de Google Trends (échelle 0-100, périodes disponibles).
- Sources publiques citées (Insee, fédérations professionnelles) : encore accessibles et gratuites ?

**m08 (persona)**
- Critères de ciblage des régies publicitaires (âge, centres d'intérêt…) : ils évoluent souvent et varient selon les pays.
- Règles de collecte de données dans les sondages et interviews (consentement, RGPD).

**m09 (sourcing)**
- Alibaba et 1688 : accès pour les acheteurs étrangers, badges de vérification, paiements protégés et leurs conditions.
- Délais indicatifs de transport (bateau, avion, train depuis l'Asie) et ordre de grandeur du fret.
- Règles douanières de l'UE pour les petits colis et seuils d'exonération de droits : en pleine évolution (suppression du seuil de 150 € annoncée).
- TVA à l'import : base de calcul, **autoliquidation**, IOSS, récupération selon le régime de TVA (redevable ou franchise en base).
- Sécurité des produits dans l'UE : règlement sur la sécurité générale des produits (GPSR), opérateur responsable dans l'UE, étiquetage, catégories soumises au marquage CE.
- Droit de rétractation dans l'UE et dans les pays francophones hors UE (Suisse, Canada…).
