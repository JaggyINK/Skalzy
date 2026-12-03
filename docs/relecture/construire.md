# Relecture qualité — parcours « Construire » (m10 à m14)

Relecture du 3 décembre 2026. Pour chaque exercice, j'ai vérifié : la bonne réponse et son unicité, l'accord entre l'explication et la réponse, les calculs `calc` (tous refaits) et leur tolérance, l'ordre des `order` et les paires des `match`, les faits, les infos datées, la cohérence entre modules, l'orthographe et le ton.

**Constat général :** aucun index `answer` n'est décalé par rapport au texte des choix, et tous les calculs sont justes. Les corrections portent surtout sur des exercices `order` dont l'ordre attendu était ambigu (plusieurs ordres défendables) et sur quelques détails de rédaction.

Validateur : `node scripts/validate-content.mjs <id>` → ✅ pour les 5 modules après correction.

## m10-site-no-code — 1 correction

| Exercice | Problème | Correction |
|---|---|---|
| m10-l10-e07 | Le distracteur « de grossesse » est absurde (la règle éditoriale demande des distracteurs plausibles). | Remplacé par « de charge ». |

## m11-hebergement — 3 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m11-l04-e08 | L'ordre « du plus simple et économique au plus puissant et technique » mélange deux axes. Il place aussi « WordPress managé » comme plus technique que le mutualisé, alors que la carte tip de la leçon dit l'inverse (« beaucoup moins de prise de tête »). L'exercice contredisait donc la leçon. | Exercice réécrit en parcours de montée en gamme (mutualisé → surveiller → ralentissements → VPS ou managé). Il colle à l'explication existante et ne fait plus doublon avec m11-q04. |
| m11-l08-e09 | Les 3 dernières étapes (tester le parcours, mesurer la vitesse, supprimer les apps) pouvaient se faire dans n'importe quel ordre. | Remplacées par 4 étapes à ordre unique : sauvegarde → mises à jour → test du parcours → corriger ou restaurer. Explication ajustée. |
| m11-l04-e05 | Le distracteur « papier » est absurde. | Remplacé par « dédié », plausible mais faux (un serveur dédié ne s'adapte pas automatiquement au trafic). |

## m12-app-no-code — 1 correction

| Exercice | Problème | Correction |
|---|---|---|
| m12-l02-e09 | « Lister les fonctions » et « Définir où l'app doit être disponible » pouvaient s'inverser, tout comme « Tester » et « Vérifier prix, limites, export ». | Ordre resserré en 4 étapes non ambiguës : besoins et plateformes → présélection (prix, limites, export) → test → choix et abonnement. |

## m13-paiements — 2 corrections

| Exercice | Problème | Correction |
|---|---|---|
| m13-l06-e09 | « Rassembler tes preuves » et « Contacter le client » pouvaient s'inverser. | Étape « Contacter le client » retirée de l'ordre et mentionnée dans l'explication (règlement à l'amiable). |
| m13-l07-e07 | Faute d'orthographe : « Ines » au lieu de « Inès ». Le prénom est écrit « Inès » ailleurs dans le parcours, et m14 reprend le même cas du pull taché. | Corrigé en « Inès ». |

## m14-gestion-boutique — 1 correction

| Exercice | Problème | Correction |
|---|---|---|
| m14-q04 | L'explication cite « Remercier », mais la réponse marquée ne remercie pas le client. | Explication alignée sur la réponse : s'excuser, solution concrète, suite claire. |

## Points relevés, non corrigés (mineurs)

- Plusieurs distracteurs volontairement humoristiques restent en place (m10-l01-e04 « imprimante / carte SIM », m12-l03-e01 « câble du chargeur »…). Ils collent au ton Duolingo, mais ils ne respectent pas à la lettre la règle « distracteurs plausibles ». À arbitrer.
- m14-l02-e01 et m14-q02 ont `unit: ""`. On pourrait mettre « gourdes » et « sacs », comme les autres calculs.
- m13-l03-e09 et m13-l08-e03 reprennent exactement les chiffres de la carte « exemple » de leur leçon. C'est acceptable pour s'entraîner, mais ce n'est pas un vrai exercice de transfert.
- Les quiz finaux reprennent souvent un exercice de leçon presque à l'identique (m12-l07-e04 / m12-q08, m12-l01-e01 / m12-q01, m10-l10-e08 / m10-q10). C'est normal pour une révision.

## Liste consolidée `toVerify`

### m10-site-no-code
- Positionnement et capacités e-commerce actuels de Shopify, Wix, Webflow, WooCommerce et Framer
- Tarifs des abonnements, thèmes et apps (les prix cités sont fictifs, pour les calculs)
- Liste exacte des mentions obligatoires (mentions légales, CGV, confidentialité, cookies) en France
- Délai de rétractation de 14 jours et ses exceptions pour la vente à distance
- Ordre de grandeur du taux de conversion moyen en e-commerce (1 à 3 %) et part du trafic mobile
- Wallets de paiement disponibles selon la plateforme

### m11-hebergement
- Délai de propagation DNS indicatif (quelques heures, jusqu'à 48 h)
- Valeurs DNS (A, CNAME) à utiliser selon chaque plateforme : se référer à l'aide officielle
- Conditions d'éligibilité des extensions .fr, .be, .ch
- Inclusion et activation automatique du certificat SSL sur les plateformes hébergées
- Exigences actuelles des grandes messageries sur SPF, DKIM et DMARC
- Tarifs des domaines, hébergements et messageries pro (les prix cités sont fictifs, pour les calculs)

### m12-app-no-code
- Capacités actuelles de Glide, Adalo, Bubble et FlutterFlow (publication native sur les stores, export de code ou de données)
- Fonctionnement et limites des builders d'apps par IA
- Possibilités des PWA selon iOS et Android (installation, notifications)
- Taux de commission de l'App Store et de Google Play (15 à 30 % selon les cas) et règles sur les paiements externes selon les pays
- Règles des stores sur les biens physiques et les contenus numériques
- Frais des comptes développeur Apple (annuels) et Google (ponctuels)
- Étapes de test obligatoires avant publication sur Google Play pour les nouveaux comptes
- Délais de validation des stores et exigences sur la politique de confidentialité et la connexion via Google/Apple
- Tarifs et paliers des outils no-code (les prix cités sont fictifs, pour les calculs)

### m13-paiements
- Tarifs et structures de frais des prestataires (Stripe, PayPal, Shopify Payments, Mollie, Adyen…) : les taux utilisés sont fictifs
- Délais de versement des prestataires
- Disponibilité de Shopify Payments selon les pays, et frais supplémentaires quand on utilise un prestataire externe sur Shopify
- Moyens de paiement locaux cités (Bancontact, TWINT) et leur popularité
- Encadrement réglementaire du paiement fractionné (crédit à la consommation, directive européenne)
- Exemptions DSP2 à l'authentification forte et règles de transfert de responsabilité 3D Secure
- Seuils de taux de litiges et montants des frais de litige chez les prestataires
- Remboursement ou non des frais de transaction en cas de remboursement, selon les prestataires
- Droit de rétractation de 14 jours et liste des exceptions
- Taux de TVA en France (20 % normal), seuils de la franchise en base, mention légale exacte
- Seuil de vente à distance dans l'UE et fonctionnement du guichet unique OSS
- Calendrier de la facturation électronique obligatoire en France

### m14-gestion-boutique
- Tarifs et modes de livraison des transporteurs (point relais, domicile, express)
- Règles sur les avis en ligne (interdiction des faux avis, obligations d'information sur la vérification des avis)
- Règles RGPD et e-privacy sur le consentement aux emails marketing (y compris l'exception pour les clients existants)
- Noms et fonctionnalités des outils d'automatisation cités (Zapier, Make) et des applis de plateforme
- Délais de réponse du service client recommandés ou exigés selon les plateformes de vente

### Points transverses (doublons entre modules à vérifier une seule fois)
- Délai de rétractation de 14 jours : cité en m10 et m13
- Wallets et moyens de paiement : cités en m10 et m13
- Tarifs des plateformes et outils : tous les prix sont fictifs, signalés comme tels dans les énoncés
