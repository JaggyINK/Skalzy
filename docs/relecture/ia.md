# Relecture qualité — parcours IA (m23 à m26)

Relecture du 2026-12-03. Pour chaque exercice (leçons + quiz final), j'ai vérifié : la bonne réponse et l'index `answer`, l'explication, les calculs `calc` (tous refaits), l'ordre des `order`, les paires des `match`, l'exactitude des faits, l'orthographe, le ton et les doublons.

**Bilan :** aucun index `answer` désaligné après le mélange des choix, et tous les calculs sont justes. J'ai fait 13 corrections ciblées et ajouté 2 points toVerify. Les ids n'ont pas changé. `node scripts/validate-content.mjs <id>` affiche ✅ pour les 4 modules.

## m23-outils-ia — 3 corrections (+1 point toVerify)

| Exercice | Problème | Correction |
|---|---|---|
| m23-q02 | Doublon exact de m23-l03-e03 (ordre Rôle → Contexte → Tâche → Format) | Remplacé par un `order` sur la méthode complète : prompt RCTF → lire le premier jet → corrections précises → vérifier les faits. L'explication est adaptée |
| m23-l07-e07 | `fill_blank` « l'___ » : l'élision trahissait la réponse (seule « indiquer » commence par une voyelle) | Prompt changé en « le ___ au public ». La bonne réponse devient « signaler » et l'explication est adaptée |
| m23-l09-e07 | `fill_blank` « on parle d'___ » : le distracteur « conversion » ne passe pas avec l'élision | « conversion » remplacé par « itération » |
| toVerify | m23-l07-e02 affirme qu'imiter une voix sans accord est « illégal » | Ajouté aux points à faire valider (droits de la personnalité) |

## m24-contenu-anime-ugc-ia — 3 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m24-l02-e06 | `match` ambigu : « UGC humain » et « Client réel » pouvaient aller tous les deux avec « texture » et « témoignage » | La 4e paire devient « Animer la vraie photo d'un produit » ↔ « Image vers vidéo IA ». Le prompt dit maintenant « solution » et non « format », et l'explication est adaptée |
| m24-q02 | Doublon exact de m24-l03-e01 (Hook → Problème → Démo → Preuve → CTA) | Remplacé par un `order` sur la production d'une pub UGC IA : script → génération → contrôle qualité et sous-titres → publication avec étiquette IA → comparaison des CPA |
| m24-l08-e06 | Le prompt « le droit à l'image concerne… la voix » est juridiquement approximatif : la voix est protégée comme attribut de la personnalité | Reformulé : « Comme son visage, la ___ d'une personne est protégée : pas de clonage sans son accord. » |

## m25-agents-ia — 2 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m25-l02-e02 | `match` ambigu : « Valider un remboursement important » pouvait aller avec « Humain » ou avec « Humain, aidé d'un résumé de l'agent » (même chose pour le litige) | La tâche devient « Négocier un contrat avec un fournisseur » ↔ « Humain » |
| m25-l07 (carte « La fiche de poste ») | L'ordre de la carte (Ton avant Quand passer la main) contredisait l'ordre attendu dans m25-l07-e06 | La carte est remise dans l'ordre de l'exercice : Rôle, Objectif, Règles, Quand passer la main, Ton, Format |

## m26-automatisation — 5 corrections (+1 précision toVerify)

| Exercice | Problème | Correction |
|---|---|---|
| m26-l01 (carte « Le calcul de Julie ») | Elle annonce « environ 15 h par mois » pour 45 min/jour, alors que m26-l01-e02 calcule 16,5 h sur 22 jours avec les mêmes chiffres | Remplacé par « environ 16,5 heures par mois (sur 22 jours) » |
| m26-l02-e03 | `order` ambigu : les deux actions finales (tableur, merci) n'avaient pas d'ordre logique entre elles | Actions dépendantes : « Créer un code promo -10 % unique » puis « Envoyer au client un merci avec ce code » |
| m26-l04-e02 | « se déclenche sous 10 unités » laisse croire que l'alerte part à 9 unités, alors que le calcul (12 − 10 = 2) suppose 10 | Remplacé par « se déclenche quand il te reste 10 unités » |
| m26-l06-e07 | `match` avec deux droites en double (« Automatiser » ×2, « Humain » ×2) : appariement ambigu dans l'app | Réécrit avec 4 réflexes distincts : programmer en lot, répondre soi-même, republier automatiquement, mettre en pause le planning |
| m26-q09 | Doublon quasi exact de m26-l09-e03 | Remplacé par un `order` sur un flow post-achat : merci → conseils à la livraison → demande d'avis → produits complémentaires |
| toVerify | « Consentement obligatoire (RGPD) » est simplifié : il y a l'exception soft opt-in, et le lien de désinscription relève du CPCE/LCEN | Précision ajoutée au point toVerify existant |

## Remarques non corrigées (à arbitrer)

- Des quiz finaux reprennent des scénarios de leçon en changeant les chiffres (m23-q05/l08-e01, m23-q07/l06-e02, m23-q09/l08-e03, m24-q04/l02-e02, m24-q08/l04-e05, m25-q09/l05-e02, m26-q04/l05-e04). Je les ai gardés : ce sont des révisions, pas des copies exactes.
- Des sujets reviennent d'un module à l'autre (voix d'un humoriste clonée dans m23-l07-e02 et m24-l04-e02, choix d'une tâche à confier dans m25-l02 et m26-l01). Ils sont cohérents entre eux, et je n'y ai pas touché.
- Il n'y a aucune contradiction de chiffres entre modules : 150 mots/min = 2,5 mots/s, la TVA est à 20 %, et les définitions de panier moyen, ROAS et CPA sont les mêmes partout.

## Points à vérifier (toVerify consolidé)

### m23-outils-ia
- Liste des principaux assistants IA, leurs éditeurs et leurs points forts actuels
- Accès au web, citations de sources et intégrations (mail, documents) selon les assistants et les offres
- Prix des abonnements IA (l'ordre de grandeur « environ 20 €/mois » est indicatif)
- Politiques de confidentialité et d'utilisation des données (offres gratuites vs pro) des principaux outils
- Limites de longueur / fenêtre de contexte des outils (exemple de 2 500 mots fictif)
- Statut juridique des droits d'auteur sur les contenus générés par IA (France / UE)
- Obligations de transparence sur les contenus générés par IA (AI Act européen, règles des plateformes)
- Droit à la voix / droit à l'image : formulation « illégal » de m23-l07-e02 à faire valider (atteinte aux droits de la personnalité)
- Règles sur le clonage de voix et l'utilisation de l'image d'une personne
- Conditions d'utilisation commerciale des générateurs d'images et de vidéos
- Taux de TVA normal en France (20 % au moment de la rédaction)
- Tarifs indicatifs de rédaction freelance utilisés dans les exemples
### m24-contenu-anime-ugc-ia
- Règles d'étiquetage du contenu généré par IA sur TikTok, Meta (Instagram/Facebook) et YouTube : options disponibles et obligations au moment de la publication
- Cadre légal européen et français sur la transparence des contenus IA (AI Act, obligations d'étiquetage des deepfakes et calendrier d'application)
- Obligations de mention des partenariats commerciaux pour les influenceurs en France (loi influenceurs de 2023 et éventuelles évolutions)
- Ordres de grandeur des tarifs UGC créateurs (120 €/vidéo utilisé comme exemple) et des abonnements d'outils IA vidéo/voix (30–45 €/mois utilisés comme exemples)
- Coût en crédits des générations vidéo IA et durée typique des clips générés (exemple : 20 crédits pour 5 s)
- Conditions d'usage commercial des outils d'avatars et de voix IA (offres gratuites vs payantes)
- Zones de sécurité et formats recommandés (9:16) pour TikTok, Reels et Shorts
- Règles des plateformes publicitaires sur les avant/après, les témoignages et l'usage de personnalités
### m25-agents-ia
- Capacités actuelles des assistants IA grand public à se connecter à des apps et à agir (connecteurs, actions, agents)
- Disponibilité et fonctionnalités des assistants IA intégrés aux plateformes e-commerce, outils de support et d'emailing
- Ordres de grandeur des tarifs des outils d'agents (exemples utilisés : 0,08–0,10 € par conversation, 49 €/mois)
- Taux d'automatisation réaliste d'un agent de service client (exemples : 60–70 % des messages)
- Obligations RGPD et AI Act applicables aux agents conversationnels (information des utilisateurs qu'ils échangent avec une IA, traitement des données clients)
- Conditions d'utilisation des sites concurrents en matière de collecte automatisée (scraping) pour la veille
### m26-automatisation
- Positionnement actuel de Zapier, Make et n8n (simplicité, nombre d'intégrations, éditeur visuel, open source et auto-hébergement de n8n)
- Modes de facturation et quotas des outils d'automatisation (tâches, opérations/crédits, exécutions) et existence d'offres gratuites
- Automatisations natives proposées par les principales plateformes e-commerce et outils d'e-mailing (panier abandonné, e-mails transactionnels)
- Règles RGPD / recommandations CNIL applicables aux e-mails de panier abandonné et au consentement marketing (exception « soft opt-in » pour les clients existants, base légale du lien de désinscription : CPCE/LCEN plutôt que RGPD seul)
- Outils de programmation natifs des réseaux sociaux (Meta, TikTok, YouTube) et possibilités de programmation via outils tiers
- Ordre de grandeur du coût d'une étape IA dans un scénario (exemple utilisé : 0,005 € par e-mail classé)
- Taux de récupération typiques des flows panier abandonné et de conversion des flows de bienvenue (exemples : 8–10 %, 6 %)
