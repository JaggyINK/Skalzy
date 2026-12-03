# Vérification des faits n°2 — modules m14 à m26

Vérification du 2026-12-03. Pour chaque point `toVerify`, j'ai relu les passages concernés (cartes, exercices, quiz, mini-jeux), puis j'ai cherché une source à jour, officielle quand c'était possible. J'ai corrigé le texte seulement quand il était faux, daté ou imprécis. Les listes `toVerify` ont été réécrites : les points vérifiés et sûrs sont retirés, et les points volatils restent avec une note courte. `lastReviewed` vaut `"2026-12"` partout.

**Bilan :** 104 points vérifiés. 7 ont donné lieu à une correction, 50 restent volatils et 47 sont OK. Après chaque module, `node scripts/validate-content.mjs <id>` affiche ✅ avec 3 mini-jeux, et le validateur complet donne 26/26 modules valides.

Le contenu était déjà prudent : la plupart des chiffres sont présentés comme des exemples ou renvoient à l'outil (« vérifie dans… »). Aucune réponse d'exercice n'a changé, sauf la question m26-q03, reformulée sans que sa réponse change.

Légende : **OK** = vérifié, retiré de `toVerify` · **Corrigé** = texte modifié · **Volatil** = gardé dans `toVerify` avec une note.

Scripts (scratchpad, hors projet) : `faits-b-grep.mjs` (recherche de passages), `faits-b-apply.mjs` (corrections, remplacement texte exact), `faits-b-toverify.mjs` (listes `toVerify`).

---

## Corrections faites (7)

| Module · emplacement | Avant | Après | Source |
|---|---|---|---|
| m26-l03 carte 1, m26-l03-e01 (paire n8n), m26-l03-e03 (explication), m26-q03 (prompt + explication) | n8n présenté comme « open source » | « code source ouvert (modèle « fair-code ») » ; la question du quiz devient « Quel outil peut être installé sur ton propre serveur ? » (réponse inchangée : n8n) | n8n se dit lui-même non open source : https://docs.n8n.io/reference/license/ · https://docs.n8n.io/choose-n8n/faircode-license/ · https://github.com/n8n-io/n8n |
| m26-l03 carte 2 | « tâches, opérations, exécutions… » | « tâches, crédits, exécutions… » (Make facture en crédits) | https://www.make.com/en/pricing · https://zapier.com/blog/make-com-pricing/ |
| m26-l05 carte 3 + m26-l05-e05 (explication) | « consentement… (RGPD) », sans exception | Consentement, avec l'exception pour les clients existants (produits similaires, possibilité de refuser) ; référence CNIL plutôt que « RGPD » seul | https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel · https://www.cnil.fr/fr/communication-electronique-quelles-regles |
| m24-l08 carte 1 | Étiquetage IA « de plus en plus inscrit dans la loi » (formulation d'avant l'entrée en vigueur) | « en Europe, l'AI Act impose depuis août 2026 de signaler les deepfakes » + plateformes | https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act |
| m24-l08 carte 1 | Mention « publicité » ou « collaboration commerciale » présentée comme les seuls mots possibles | « … ou mention équivalente » (art. 5-2 de la loi 2023-451, en vigueur depuis le 8 novembre 2024 : ces mots sont des exemples) | https://www.legifrance.gouv.fr/loda/id/JORFTEXT000047663185 |
| m25-l08 carte 4 | Rien sur l'obligation de dire au client qu'il parle à une IA | Ajout : « depuis août 2026, l'AI Act exige que le client sache qu'il échange avec une IA (sauf si c'est évident) » | https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act |
| m15-l07-e06 (explication) | « Les règles sur les prix barrés sont à vérifier » | Règle précise : prix barré = prix le plus bas des 30 jours avant la promo | https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir |

---

## m14 — Gérer sa boutique

| Point | Verdict | Source / remarque |
|---|---|---|
| Tarifs et modes de livraison des transporteurs | Volatil | Le module reste au niveau des principes (point relais souvent moins cher, poids et dimensions). Aucun tarif cité. |
| Règles sur les avis en ligne (faux avis, information sur la vérification) | OK | La DGCCRF confirme l'interdiction des faux avis (pratique commerciale trompeuse) et l'obligation d'indiquer si et comment les avis sont vérifiés (décret 2017-1436) : https://economie.gouv.fr/dgccrf/les-fiches-pratiques/avis-en-ligne-attention-aux-faux-commentaires |
| Consentement aux e-mails marketing (y compris l'exception pour les clients existants) | OK | m14-l06 dit « en général le consentement » et renvoie aux règles pour les clients existants, ce qui est exact : https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel |
| Outils d'automatisation (Zapier, Make) et applis de plateforme | Volatil | Zapier et Make existent et connectent bien des applis. Les fonctions évoluent. |
| Délais de réponse du service client | OK | « 24 h ouvrées » est présenté comme un objectif conseillé, pas comme une règle de plateforme. Rien à vérifier. |

## m15 — Les bases du marketing

| Point | Verdict | Source / remarque |
|---|---|---|
| Recherche d'antériorité et dépôt de marque (INPI, EUIPO) | Volatil (reformulé) | Le module conseille seulement de vérifier les bases de marques (INPI), sans procédure ni coût. Aucun montant à vérifier. |
| Pratiques trompeuses (fausse rareté, faux compte à rebours, faux avis) | OK | Ce sont des pratiques commerciales trompeuses. Voir la fiche DGCCRF sur les avis ci-dessus. |
| Prix barrés / prix de référence | **Corrigé** (précisé) | Art. L112-1-1 du code de la consommation, depuis le 28 mai 2022 : prix le plus bas des 30 jours précédents. https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/annonces-de-reduction-de-prix-ce-que-vous-devez-savoir |
| RGPD et collecte d'e-mails contre un cadeau (lead magnet) | Volatil | Le module n'énonce aucune règle sur ce point (m15-l07-e07 décrit seulement le mécanisme). Je n'ai pas vérifié en détail la position de la CNIL sur la contrepartie au consentement. |

## m16 — Le marketing digital

| Point | Verdict | Source / remarque |
|---|---|---|
| Délai de résultats en SEO (« plusieurs mois ») | OK | Google parle de 4 mois à 1 an : https://developers.google.com/search/docs/fundamentals/do-i-need-seo |
| Enchères Google Ads (enchère + qualité, paiement au clic) | OK | L'Ad Rank combine l'enchère et la qualité (CTR attendu, pertinence, page de destination) : https://support.google.com/google-ads/answer/1722122 |
| Usages et publics des réseaux sociaux | Volatil | Ce sont des tendances générales, sans chiffres. |
| E-mail marketing B2C : consentement préalable et lien de désinscription | OK | https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel |
| Fiabilité du taux d'ouverture | OK | Apple Mail Privacy Protection gonfle les ouvertures. Pas de page Apple trouvée, mais les éditeurs d'e-mailing concordent : https://mailchimp.com/help/apple-privacy-faq/ |
| Loi influenceurs (mention, produits interdits) | OK, avec une note volatile | m16 dit « mention de type… », ce qui est exact (art. 5-2 : mention équivalente admise). L'article 4 (produits interdits) a une version en vigueur depuis le 1er juillet 2026 : https://www.legifrance.gouv.fr/loda/id/JORFTEXT000047663185 |
| Consentement aux cookies et limites de suivi (retargeting) | Volatil | Le principe est juste, mais les règles des navigateurs et des OS évoluent. |
| Modèles d'attribution | Volatil | Le module cite seulement le « dernier clic » et dit que d'autres modèles existent. |

## m17 — Le marketing organique

| Point | Verdict | Source / remarque |
|---|---|---|
| Formats mis en avant et leurs limites (durée, slides) | Volatil | Le module renvoie à l'appli (m17-l03 carte 4, m17-l03-e09). |
| Signaux des algorithmes | OK | Présentés comme principes généraux à poids variable. Pas de chiffre. |
| Filigrane d'une autre appli | Volatil | Instagram ne recommande pas les Reels avec le logo d'une autre appli (annonce de 2021, confirmée par Adam Mosseri). Je n'ai pas trouvé de page d'aide officielle récente : https://www.socialmediatoday.com/news/instagram-clarifies-including-your-own-logo-on-a-reel-is-ok/730852/ · https://tubefilter.com/2021/02/10/instagram-reels-with-tiktok-watermark-less-discoverable/. La formulation « certaines plateformes semblent… » reste juste. |
| Coût pour 1 000 vues (8 €) | Volatil | C'est un exemple fictif, présenté comme tel. |
| Droit à l'image et réutilisation de contenus clients | OK | m17-l07-e08 exige l'accord. C'est le principe du droit à l'image (art. 9 du code civil), présenté comme règle de prudence. |

## m18 — Le marketing par la publicité

| Point | Verdict | Source / remarque |
|---|---|---|
| Noms des objectifs de campagne | Volatil | Le module retient des familles et renvoie aux outils (m18-l03-e09). Meta : Notoriété, Trafic, Interactions, Prospects, Promotion d'app, Ventes (sources secondaires, par ex. https://www.jonloomer.com/meta-campaign-objectives-best-practices/amp/). |
| Options de ciblage et confidentialité | Volatil | Présentées comme évolutives (m18-l04-e09). |
| Profils d'audience des régies | Volatil | Tendances seulement (TikTok et Snapchat « plus jeunes »), sans chiffre. |
| Repères de test (1–2 × CPA) et de scaling (+20 %) | Volatil | Le module les présente bien comme des repères courants, pas des règles. |
| Phase d'apprentissage | OK | Meta parle d'environ 50 événements d'optimisation en 7 jours (sources secondaires, par ex. https://www.jonloomer.com/learning-phase/). m18 n'avance aucun chiffre. |
| « Booster » ou gestionnaire de publicités | OK | Le boost offre moins de réglages : principe stable, formulé avec « souvent ». |
| Hausse saisonnière des CPM | OK | Principe général, sans chiffre. |

## m19 — TikTok

| Point | Verdict | Source / remarque |
|---|---|---|
| Types de comptes (personnel / professionnel) | OK | |
| Restrictions de musique des comptes professionnels | OK | Les comptes professionnels sont limités à la Commercial Music Library : https://ads.tiktok.com/help/article?aid=10005905 |
| Lien cliquable en bio | Volatil | Environ 1 000 abonnés pour un compte personnel, conditions variables pour un compte professionnel (sources tierces, pas de page TikTok trouvée). Le module dit « quand la fonction est disponible pour ton compte » : c'est juste. |
| TikTok Shop : pays, inscription, commissions (8 % et 10 % en hypothèses) | Volatil | Ouvert en France. Taux standard annoncé à 9 % depuis le 8 janvier 2026 (5 % avant), selon des sources tierces : https://www.ecommerce-nation.fr/tiktok-shop-les-commissions-doublent-janvier-2026/ · https://marketing4ecommerce.net/en/tiktok-shop-increases-commission/. Je n'ai pas consulté le Seller Center. Les exercices gardent 8 % et 10 %, clairement présentés comme hypothèses (« Imaginons… »). |
| Exigences de performance vendeur | OK | Formulées comme principe (délais, annulations, pénalités possibles). |
| CapCut : disponibilité, gratuit ou payant | Volatil | Le module le dit déjà (m19-l05 carte 4). |
| TikTok Ads Manager : objectifs, budgets minimums | Volatil | Le module renvoie au gestionnaire. |
| Pixel TikTok / intégration | OK | « pixel TikTok (ou une intégration équivalente) » reste exact. |
| Spark Ads (autorisation, interactions) | OK | Autorisation par code du créateur, de durée limitée : https://ads.tiktok.com/help/article/about-spark-ads-code-error-notifications-in-tiktok-ads-manager · https://ads.tiktok.com/resources/help/article/how-to-use-content-suite-to-create-and-launch-spark-ads |
| Conditions d'accès au LIVE | Volatil | 18 ans minimum, avec des critères d'abonnés : https://newsroom.tiktok.com/tiktoklive?lang=en-ZA. Le module ne cite pas de chiffre. |
| Influence commerciale et outils de mention | OK | Art. 5-2 de la loi 2023-451 : https://www.legifrance.gouv.fr/loda/id/JORFTEXT000047663185 |

## m20 — Meta Ads

| Point | Verdict | Source / remarque |
|---|---|---|
| Nom de l'outil (portefeuille business, ex-Business Manager) | Volatil | Renommage confirmé par des sources secondaires (https://madgicx.com/answers/business-manager-vs-business-portfolio). Le module prévient que les noms changent. |
| Dépassement du budget quotidien | OK | Jusqu'à +75 % certains jours, 7 × le budget quotidien sur la semaine (sources secondaires citant l'aide Meta : https://www.jonloomer.com/updates-to-meta-ads-budgeting/). m20-l01-e07 renvoie à l'aide Meta : exact. |
| API de conversions, déduplication, outil de test des événements | OK | Déduplication par `event_id` + nom d'événement, et outil Test Events : https://developers.facebook.com/docs/marketing-api/conversions-api/deduplicate-pixel-and-server-events · https://developers.facebook.com/documentation/ads-commerce/conversions-api/verifying-setup |
| Intégrations e-commerce officielles (Shopify) | OK | Principe juste : l'intégration installe le pixel et l'API de conversions. Je n'ai pas consulté de page dédiée. |
| Liste des objectifs | OK | Les 6 objectifs ODAX (sources secondaires). Le module en cite 5 avec « les noms peuvent évoluer ». |
| Seuil d'apprentissage (environ 50 par semaine) | Volatil | Toujours 50 en 7 jours d'après les sources secondaires, mais Meta a testé un seuil à 10 : https://www.jonloomer.com/learning-phase/ |
| Advantage campaign budget | Volatil (regroupé) | Nom à surveiller. |
| Gamme Advantage+ | Volatil (regroupé) | Les campagnes ont été renommées (« Advantage+ sales »). Le module reste générique. |
| Ciblage détaillé, audiences similaires et personnalisées | OK | Présentés de façon générique. |
| Formats et ratios (9:16, 4:5, 1:1) | OK | Repères standards. |
| Fenêtres d'attribution et colonnes | Volatil | Les fenêtres « vue » de 7 et 28 jours ont été retirées le 12 janvier 2026 (sources secondaires : https://www.dataslayer.ai/blog/meta-ads-attribution-window-removed-january-2026). Le module dit seulement de vérifier la fenêtre utilisée. |
| Outil de test A/B | OK | Il existe. Le module ne le nomme pas précisément. |
| Standards publicitaires (interdits, restreints, attributs personnels) | Volatil | Les principes sont justes. Le détail évolue. |
| Réexamen d'un compte restreint | Volatil (regroupé) | Le module reste au niveau du principe (corriger ou demander un nouvel examen). |

## m21 — YouTube

| Point | Verdict | Source / remarque |
|---|---|---|
| Seuils du Programme Partenaire | Volatil | 1 000 abonnés + 4 000 h (12 mois) ou 10 M de vues de Shorts (90 jours). Palier élargi à 500 abonnés : https://support.google.com/youtube/answer/72851 · https://support.google.com/youtube/answer/13429240 · https://www.youtube.com/creators/partner-program. Le module ne cite pas de chiffre et renvoie à l'aide officielle. |
| Part des revenus reversée | OK | Aucun pourcentage dans le module. |
| Durée maximale d'un Short | Volatil | 3 minutes depuis le 15 octobre 2024 : https://support.google.com/youtube/answer/15424877. Le module renvoie à la règle actuelle, et m21-l03-e09 (« fixée une fois pour toutes » = faux) reste juste. |
| Outil de test A/B de miniatures | Volatil | Existe et teste aussi les titres (jusqu'à 3 variantes) : https://support.google.com/youtube/answer/16391400 |
| Limites de caractères | OK | Pas de chiffre dans le module. |
| Rôle des tags | OK | « rôle mineur selon YouTube » est exact. |
| Personnalisation de chaîne | OK | Bannière, bande-annonce, liens existent. Le module renvoie à YouTube Studio. |
| Formats d'annonces et facturation (CPV) | Volatil | Formats désactivables et non désactivables confirmés : https://support.google.com/google-ads/answer/2375464 |
| Déclaration des partenariats rémunérés | OK | L'option YouTube existe, et l'obligation française vient de l'art. 5-2 de la loi 2023-451. |
| RPM et CPV des exemples | Volatil (regroupé) | Exemples indicatifs. |
| Bouton « Passer » après environ 5 s | OK | « Après 5 secondes, le spectateur peut passer l'annonce » : https://support.google.com/google-ads/answer/2375464 |

## m22 — Le personal branding

| Point | Verdict | Source / remarque |
|---|---|---|
| Obligations légales de l'influence commerciale | OK | m22-l08 carte 3 dit « ex. « collaboration commerciale » » : exact (art. 5-2, mention équivalente admise). https://www.legifrance.gouv.fr/loda/id/JORFTEXT000047663185 |
| Règles des plateformes pour le contenu sponsorisé | Volatil | Outils et intitulés évoluent. |
| Formules du taux d'engagement | OK | m22-l04-e03 dit déjà qu'il existe d'autres formules. La formule est donnée dans l'énoncé. |
| Profil d'audience des plateformes | OK | Formulé « en général », sans chiffre. |
| Règles sur les avis en ligne | OK | Voir la fiche DGCCRF (m14). |
| Taux de conversion des exemples | Volatil | Indicatifs. |

## m23 — Maîtriser les outils IA

| Point | Verdict | Source / remarque |
|---|---|---|
| Principaux assistants et éditeurs | Volatil (regroupé) | Les couples assistant / éditeur sont corrects. Le module prévient que tout change « tous les quelques mois ». |
| Accès au web, sources, intégrations | Volatil (regroupé) | |
| Prix des abonnements (environ 20 €/mois) | Volatil (regroupé) | Ordre de grandeur, présenté comme tel. |
| Politiques de confidentialité | Volatil (regroupé) | |
| Fenêtre de contexte (exemple de 2 500 mots) | OK | Exemple fictif d'outil, sans affirmation générale. |
| Droit d'auteur sur les contenus générés | Volatil | Sujet en évolution, présenté comme tel. |
| Transparence des contenus IA (AI Act, plateformes) | OK | m23-l07 carte 3 : « de plus en plus de règles (plateformes, loi) exigent d'indiquer… » reste exact. L'art. 50 s'applique depuis le 2 août 2026 : https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act |
| m23-l07-e02 : « illégal » d'imiter une voix sans accord | OK | La voix est un attribut de la personnalité, et l'art. 226-8 du code pénal (modifié par la loi SREN du 21 mai 2024) réprime la diffusion sans consentement d'un contenu généré par algorithme qui reproduit la voix ou l'image d'une personne : https://cnil.fr/fr/hypertrucage-deepfake · https://www.resemble.ai/laws-and-regulations/france-sren-law-loi-n-2024-449. Je n'ai pas pu ouvrir l'article sur Légifrance (erreur 404 sur l'URL testée). |
| Clonage de voix et image d'une personne | OK | Même base. |
| Usage commercial des générateurs | Volatil | Conditions variables selon les outils et les offres. |
| TVA normale à 20 % | OK | Taux normal inchangé. |
| Tarifs de rédaction freelance | OK | Exemples fictifs. |

## m24 — Contenu animé & UGC IA

| Point | Verdict | Source / remarque |
|---|---|---|
| Étiquetage IA sur TikTok, Meta, YouTube | Volatil | Les trois plateformes demandent d'étiqueter le contenu réaliste généré par IA (TikTok : étiquette AIGC ; Meta : « AI info » ; YouTube : déclaration « contenu modifié ou synthétique »). Sources secondaires : https://billo.app/blog/ai-labeling/ · https://techcrunch.com/2024/05/09/tiktok-automatically-label-ai-generated-content-created-other-platforms |
| AI Act : transparence et calendrier | **Corrigé** | Art. 50 applicable depuis le 2 août 2026. Délai jusqu'au 2 décembre 2026 pour le marquage technique (art. 50(2)) des systèmes déjà sur le marché : https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act |
| Mention des partenariats (loi de 2023 et évolutions) | **Corrigé** | « ou mention équivalente » (ordonnance 2024-978, art. 5-2). Autre point : l'art. 5 impose « Images virtuelles » pour les visages ou silhouettes générés par IA dans les contenus d'influenceurs. Je l'ai ajouté en note `toVerify` plutôt que dans le texte (le module ne traite pas des influenceurs virtuels). https://www.legifrance.gouv.fr/loda/id/JORFTEXT000047663185 |
| Tarifs UGC et abonnements d'outils | Volatil | Exemples. |
| Crédits et durée des clips IA | Volatil (regroupé) | Exemple fictif d'outil. |
| Usage commercial des outils d'avatars et de voix | OK | Le module dit de lire les conditions d'usage (m24-l04-e09). |
| Zones de sécurité et 9:16 | OK | Principe stable. |
| Règles pub sur avant/après, témoignages, personnalités | OK | Formulées comme principes (pas d'imitation de célébrité, avant/après encadrés). |

## m25 — Les agents IA

| Point | Verdict | Source / remarque |
|---|---|---|
| Capacités des assistants à se connecter et agir | Volatil (regroupé) | Le module le dit (« changent tous les quelques mois »). |
| Assistants intégrés aux plateformes | Volatil (regroupé) | |
| Tarifs des outils d'agents (exemples) | Volatil | Exemples indicatifs. |
| Taux d'automatisation (60–70 %) | Volatil (regroupé) | |
| RGPD et AI Act pour les agents conversationnels | **Corrigé** | Ajout de l'obligation d'informer le client qu'il échange avec une IA (art. 50(1), applicable depuis le 2 août 2026) : https://digital-strategy.ec.europa.eu/en/faqs/transparency-obligations-under-article-50-ai-act |
| Scraping et conditions d'utilisation | Volatil | Le module dit de respecter les CGU des sites consultés. |

## m26 — L'automatisation

| Point | Verdict | Source / remarque |
|---|---|---|
| Positionnement de Zapier, Make, n8n | **Corrigé** | n8n n'est pas open source au sens de l'OSI (licence « Sustainable Use », modèle « fair-code ») : https://docs.n8n.io/reference/license/ |
| Facturation, quotas, offres gratuites | **Corrigé** et volatil | Make facture en crédits (offre gratuite à 1 000 crédits/mois), Zapier en tâches (offre gratuite à 100 tâches/mois) : https://www.make.com/en/pricing · https://zapier.com/blog/make-com-pricing/. Les exercices (750 et 1 000 « tâches » incluses) restent des forfaits fictifs cohérents. |
| Automatisations natives des plateformes et outils d'e-mailing | OK | Principe juste (e-mails de commande, panier abandonné). |
| RGPD / CNIL : panier abandonné, soft opt-in, base légale | **Corrigé** | Consentement préalable, sauf pour les clients existants sur des produits analogues (art. L34-5 CPCE) : https://www.cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel. Je n'ai pas trouvé de recommandation CNIL propre au panier abandonné (point gardé volatil). |
| Programmation native des réseaux et outils tiers | Volatil (regroupé) | Formulé « souvent », sans nom d'outil. |
| Coût d'une étape IA (0,005 €) | Volatil (regroupé) | Exemple. |
| Taux de récupération et de conversion des flows | Volatil (regroupé) | Exemples. |

---

## Ce que je n'ai pas pu confirmer à la source officielle

- **Commission TikTok Shop France (9 %)** : seulement des sources tierces. Le Seller Center n'a pas été consulté.
- **Seuil d'apprentissage Meta, budget +75 %, retrait des fenêtres d'attribution « vue »** : sources secondaires concordantes, mais aucune page de l'aide Meta ouverte.
- **Lien en bio et LIVE TikTok** : aucune page support.tiktok.com trouvée. J'ai utilisé le newsroom TikTok et des guides tiers.
- **Art. 226-8 du code pénal** : la version consolidée n'a pas pu être ouverte sur Légifrance. J'ai utilisé la CNIL et des sources secondaires.
- **Filigranes sur Instagram** : position publique de 2021, sans page d'aide récente.
- **Collecte d'e-mails contre un cadeau** : position de la CNIL non vérifiée en détail. Le module n'énonce pas de règle sur ce point.
