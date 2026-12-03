# Vérification des faits : modules m01 à m13

Date : 3 décembre 2026. Périmètre : les points `toVerify` des modules m01 à m13, vérifiés par recherche web et comparés au texte des cartes, exercices, quiz et mini-jeux.

## Bilan

- **77 points** examinés.
- **11 corrigés** : texte modifié dans le module.
- **30 OK** : retirés de `toVerify`.
- **36 restent volatils** : gardés dans `toVerify`, avec une note courte. Parmi eux, 2 points internes (mécaniques de l'app, cohérence avec `curriculum.json`) et environ 15 points **non revérifiés** : aucune recherche concluante ou pas de source officielle trouvée. Ils sont signalés « non revérifié en 2026-12 » dans le module.
- Les 6 points corrigés et encore susceptibles d'évoluer restent aussi dans `toVerify` : mention 293 B / CIBS, douane, mentions obligatoires, Bubble, paiement fractionné, facturation électronique.
- `lastReviewed: "2026-12"` est présent dans les 13 modules.
- Validateur : `node scripts/validate-content.mjs <id>` est ✅ pour les 13 modules, chacun avec 3 mini-jeux.
- Scripts utilisés (scratchpad) : `faits-a-dump.mjs` (extraction des textes), `faits-a-apply.mjs` (corrections), `faits-a-toverify.mjs` (listes `toVerify`).

Remarque transversale : `service-public.fr` redirige désormais (301) vers `service-public.gouv.fr`. Les mentions « service-public.fr » du contenu fonctionnent toujours, donc je ne les ai pas modifiées.

Légende : **OK** = exact et durable, retiré de `toVerify`. **Corrigé** = texte modifié. **Volatil** = gardé dans `toVerify`.

---

## m01 Bienvenue

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Mécaniques de l'app (XP, vies, série, badge) | Volatil (interne) | Aucune : non vérifiable sur le web | À aligner avec le comportement réel de l'app |
| 5 parcours et nombre de leçons | Volatil (interne) | `content/curriculum.json` | Aucune |
| Exemples de marketplaces (Amazon, Etsy, Vinted) | Volatil (non revérifié) | Pas de recherche dédiée | Aucune |
| Affiliation à 5 % | Volatil | Fourchettes divergentes selon des sources secondaires (ex. https://www.leptidigital.fr/logiciels/amazon-partenaires/, https://www.shopify.com/fr/blog/affiliation-amazon). Barème officiel Amazon non consulté | Présenté comme un exemple : pas de changement |

## m02 Prérequis

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Plafonds et taux de la micro-entreprise | OK | Aucun chiffre cité dans le module (taux de 12 % explicitement fictif) | Aucune |
| Franchise en base et mention « art. 293 B du CGI » | **Corrigé** + volatil | https://bofip.impots.gouv.fr/bofip/14901-PGP.html : la TVA passe au CIBS le 1er janvier 2027, renvois au CGI admis jusqu'au 30 juin 2028. Seuils 85 000 € / 37 500 € maintenus en 2026 : https://entreprendre.service-public.gouv.fr/actualites/A17995 | Carte TVA : ajout « la référence change en 2027, quand la TVA passe dans un nouveau code, le CIBS ». Explication de m02-l05-e05 : « Dès 2027, elle renverra au CIBS (l'ancienne formule reste admise jusqu'à mi-2028) ». Le nouvel article exact (L. 233-3 du CIBS selon des sites spécialisés) n'est **pas confirmé** par une source officielle : il n'est donc pas cité |
| Inscription gratuite sur le guichet unique | OK | https://entreprendre.service-public.gouv.fr/vosdroits/F36746 (formalites.entreprises.gouv.fr, opéré par l'INPI, gratuit) | Aucune |
| Compte bancaire dédié en micro-entreprise | **Corrigé** | https://entreprendre.service-public.gouv.fr/vosdroits/F35991 (vérifié le 28/05/2026) : pour une **activité commerciale**, compte dédié obligatoire quel que soit le CA ; sinon au-delà de 10 000 € de CA deux années de suite | Le module disait « obligatoire au-delà d'un certain CA », ce qui est faux pour l'achat-revente. Carte m02-l07 réécrite. m02-l07-e02 : nouveau prompt (cas achat-revente), nouveaux choix et nouvelle explication, bonne réponse « obligatoire dès le départ » (index 1 inchangé). m02-l07-e04 : Samia devient artisane (« bijoux qu'elle fabrique elle-même ») pour que le scénario reste juste |
| Rétractation de 14 jours et exceptions | OK + **ajout** | https://www.service-public.gouv.fr/particuliers/vosdroits/F10485 ; fonction de rétractation en ligne obligatoire depuis le 19/06/2026 (directive 2023/2673, ordonnance et décret du 05/01/2026) : https://www.quechoisir.org/actualite-achats-en-ligne-les-sites-doivent-desormais-proposer-un-bouton-de-retractation-n177246/ | Carte « droit de rétractation » : ajout « depuis juin 2026 ton site doit proposer une fonction de rétractation en ligne » |
| Consentement pour l'emailing et les cookies | OK | https://cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel (consentement préalable, exception pour les clients et les produits analogues) | Aucune : les formulations « en général » sont justes |
| EURL (gérant TNS) / SASU (assimilé salarié) | OK | https://bpifrance-creation.fr/moment-de-vie/quelle-est-situation-sociale-fiscale-du-gerant-deurl ; https://entreprendre.service-public.gouv.fr/vosdroits/F36239 | Aucune |
| Prix du petit matériel photo | Volatil (non revérifié) | Pas de source | Aucune |

## m03 Budget

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Abonnement ~30 €/mois, domaine ~12 €/an | Volatil | https://www.shopify.com/fr/tarifs : Basic à 36 €/mois en mensuel, 27 €/mois en annuel. Prix des domaines non revérifié | « Environ 30 € » reste un ordre de grandeur juste : pas de changement |
| Frais fictifs (2 % + 0,25 €, commission de 15 %) | OK | https://stripe.com/fr/pricing (1,5 % + 0,25 € pour les cartes de l'EEE) ; ~15 % sur la plupart des catégories Amazon (presse : https://www.repricer.com/fr/blog/amazon-seller-fees/) | Ordres de grandeur crédibles |
| Coefficient de 2,5 à 3 | Volatil | Repère de pratique, sans source officielle | Aucune |
| Repères de test pub et budgets minimums | Volatil (non revérifié) | Pas de source | Le texte renvoie déjà à l'outil pub |
| Délais de versement | OK | https://support.stripe.com/questions/waiting-period-for-first-payout-on-stripe (premier versement en 7 à 14 jours) ; https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries/france/payouts | « Quelques jours », « à vérifier » : juste |
| Rétractation (m03-l07-e06) | OK | https://www.service-public.gouv.fr/particuliers/vosdroits/F10485 | Aucune |

## m04 Outils indispensables

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Tarifs et essais des plateformes | Volatil | https://www.shopify.com/fr/tarifs (essai de 3 jours, frais tiers de 2 % sur Basic) | Le texte reste général (« essai gratuit », « vérifie la page tarifs ») : juste |
| Offres gratuites des outils | Volatil | https://www.omnisend.com/blog/mailchimp-pricing-increase/ ; https://geekflare.com/guides/free-email-marketing-tools/ (chiffres divergents ; Mailchimp a réduit son offre gratuite en 2026) | « Offre gratuite limitée » reste juste |
| Usage commercial des contenus CapCut et Canva | Volatil | https://www.capcut.com/clause/material-license-agreement (sons « commerciaux » distincts, licence limitée à certaines plateformes). Canva non revérifié | Le texte demande déjà de vérifier la licence |
| Bibliothèques publicitaires | OK | https://support.tiktok.com/en/account-and-privacy/personalized-ads-and-data/commercial-content-library | Noms génériques, justes |
| Cookies et emailing (RGPD, CNIL) | OK | https://cnil.fr/fr/la-prospection-commerciale-par-courrier-electronique-sms-mms-et-automate-dappel | Aucune |
| Brevo (ex-Sendinblue), Google Analytics | Volatil (non revérifié) | Pas de page dédiée consultée | Aucune |
| Données des IA grand public | Volatil | https://www.anthropic.com/news/updates-to-our-consumer-terms (Claude : entraînement sauf refus depuis 2025). ChatGPT et Gemini non revérifiés | « Selon l'outil et ses réglages » : juste |

## m05 Choisir sa niche

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Google Trends (échelle de 0 à 100, relative) | OK | https://support.google.com/trends/answer/4365533?hl=fr | Aucune |
| Réglementations (cosmétiques, compléments, jouets…) | Volatil (non revérifié) | Pas de source consultée | Formulé en principes |
| Allégations de santé | Volatil (non revérifié) | Pas de source consultée | Formulé en principes |
| Nombre de chiens (8 millions) | **Corrigé** | I-CAD, ~9,5 millions de chiens identifiés (≈ 90 % du total) : https://www.santevet.com/articles/population-canine-en-France-chiffres-et-tendances ; https://www.i-cad.fr/uploads/CP_ICAD_Bilan.Estival_Sept25.pdf | m05-l07-e06 : contexte « en France, près de 10 millions (ordre de grandeur) », réponse 1 200 000 → **1 500 000**, explication recalculée |

## m06 Problème / solution

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Pré-vente (délais, remboursement) | OK | https://www.economie.gouv.fr/dgccrf/les-fiches-pratiques/e-commerce-les-regles-entre-professionnels-et-consommateurs (livraison au plus tard 30 jours si aucun délai n'est indiqué, art. L. 216-1) | « Délai réaliste, remboursement clair, souvent une exigence légale » : juste |
| Allégations de performance, pratiques trompeuses | Volatil (non revérifié) | Pas de source consultée | Aucune |
| Repère des 40 % (Sean Ellis) | OK | https://review.firstround.com/how-to-measure-product-market-fit/ | Déjà formulé « indicateur, pas une loi » |
| Étiquetage alimentaire en petite série | Volatil (non revérifié) | Pas de source consultée | Aucune |

## m07 Analyse de marché

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Bibliothèques pub Meta et TikTok | Volatil | https://support.tiktok.com/en/account-and-privacy/personalized-ads-and-data/commercial-content-library (EEE, Suisse, Royaume-Uni ; pas de données de dépenses). Filtres de Meta non revérifiés | Le texte dit déjà « parfois depuis quand », « vérifie sur place » |
| Google Trends | OK | https://support.google.com/trends/answer/4365533?hl=fr | Aucune |
| Insee et fédérations | Volatil (non revérifié) | Pas de source consultée | Aucune |

## m08 Persona

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Critères de ciblage des régies | Volatil (non revérifié) | Pas de source consultée | Le texte reste général |
| RGPD dans les sondages et interviews | Volatil (rappel éditorial) | Principes de consentement de la CNIL : https://www.cnil.fr/fr/communication-electronique-quelles-regles | Gardé comme rappel |

## m09 Sourcing

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Alibaba et 1688 | Volatil | Trade Assurance (commandes payées sur la plateforme) : https://seller.alibaba.com/kr/usage-guidelines/trade-assurance-order-guide. Pour 1688, seulement des sources secondaires (https://yakkyofy.com/is-1688-legit/) | Le texte (« badges utiles, pas une garantie », « vérifie les conditions ») est juste |
| Délais et coût du fret | Volatil | https://www.chrobinson.com/fr-fr/resources/insights-and-advisories/north-america-freight-insights/apr-2026-freight-market-update/ocean/ (détour par le Cap, +10 à 14 jours) | « 4 à 8 semaines » gardé comme ordre de grandeur |
| Petits colis et seuils douaniers | **Corrigé** + volatil | https://www.douane.gouv.fr/fiche/droit-de-douane-forfaitaire-de-3-euros-sur-les-ventes-distance-de-biens-importes (fin de l'exonération pour les envois ≤ 150 €, 3 € par article depuis le 01/07/2026) ; https://www.douane.gouv.fr/petits-colis-ce-qui-change-pour-vos-achats-en-ligne | Carte « Bateau ou avion ? / règles » : ajout de l'exemple « depuis juillet 2026, les petits colis importés de 150 € ou moins ne sont plus exonérés de droits de douane dans l'UE » |
| TVA à l'import et autoliquidation | **Corrigé** (précision) | https://www.douane.gouv.fr/demarche/beneficier-automatiquement-de-lautoliquidation-de-la-tva-limport (obligatoire et automatique depuis le 01/01/2022) | m09-l08-e04 : « souvent par autoliquidation » → « par autoliquidation sur la déclaration de TVA » |
| Sécurité des produits (GPSR), opérateur dans l'UE, marquage CE | OK | https://eur-lex.europa.eu/FR/legal-content/summary/general-product-safety-regulation-2023.html (applicable depuis le 13/12/2024) | Aucune |
| Rétractation UE et hors UE | Volatil | UE : https://www.service-public.gouv.fr/particuliers/vosdroits/F10485. Hors UE (Suisse, Canada) : non revérifié | Aucune |

## m10 Site no-code

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Positionnement Shopify, Wix, Webflow, Woo, Framer | Volatil | Framer : e-commerce via plugins tiers (https://www.framer.com/marketplace/plugins/framer-commerce) ; Webflow, Wix non revérifiés en détail | « Framer : e-commerce limité » reste juste |
| Tarifs fictifs | OK | Fictifs, signalés comme tels | Aucune |
| Mentions et pages obligatoires | **Corrigé** + volatil | https://www.quechoisir.org/actualite-achats-en-ligne-les-sites-doivent-desormais-proposer-un-bouton-de-retractation-n177246/ | Carte m10-l07 : ajout « une fonction de rétractation en ligne (depuis juin 2026) ». Le corps fait 450 caractères, la limite exacte |
| Rétractation de 14 jours | OK | https://www.service-public.gouv.fr/particuliers/vosdroits/F10485 | Aucune |
| Conversion de 1 à 3 %, part du mobile | Volatil | https://contentsquare.com/fr-fr/blog/taux-conversion-ecommerce/ (3,4 % sur desktop en 2025) ; https://www.lafabriquedunet.fr/taux-de-conversion-ecommerce-statistiques-et-benchmarks/ (2 à 3 %) | « Souvent autour de 1 à 3 % » reste défendable |
| Wallets par plateforme | Volatil (non revérifié) | Pas de source consultée | Aucune |

## m11 Hébergement

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Propagation DNS (jusqu'à 48 h) | Volatil | Communauté et aide Shopify (https://help.shopify.com/en/manual/domains/troubleshoot-issues-with-domains). Pas de garantie officielle trouvée | « Parfois jusqu'à 48 h » : juste |
| Valeurs A et CNAME | OK | Le module renvoie à l'aide de la plateforme | Aucune |
| Éligibilité .fr, .be, .ch | Volatil | .fr : https://www.afnic.fr/en/resources/faq/general-faq/ (résidents de l'UE, de la Suisse, du Liechtenstein, de la Norvège et de l'Islande). .ch : https://www.nic.ch/terms/agb/ (ouvert, adresse suisse exigible). .be non revérifié | Le texte dit déjà « certaines ont des conditions » |
| SSL inclus et automatique | OK | https://help.shopify.com/en/manual/domains/ssl | Aucune |
| SPF, DKIM, DMARC | OK | Gmail et Yahoo depuis 2024, Microsoft depuis le 05/05/2025 : https://knowledge.broadcom.com/external/article/278389 (source secondaire) | « De plus en plus strictes » : juste |
| Tarifs fictifs | OK | Fictifs | Aucune |

## m12 App no-code

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Capacités de Glide, Adalo, Bubble et FlutterFlow | **Corrigé** + volatil | Bubble Native Mobile sorti de bêta : https://bubble.io/blog/native-mobile-ga/. Glide en PWA uniquement, Adalo publie sur les stores : sources Adalo (concurrent), https://www.adalo.com/posts/glide-review/ | Carte m12-l02 : « Bubble : apps web complexes » → « apps complexes avec beaucoup de logique (web, et désormais mobile natif) ». Les exercices de correspondance restent justes (point fort : web + logique) |
| Builders d'apps par IA | Volatil (non revérifié) | Pas de source consultée | Aucune |
| PWA sur iOS et Android | OK | https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/ (push pour les web apps installées depuis iOS 16.4) | « Varie selon le téléphone » : juste |
| Commissions des stores (15 à 30 %) | Volatil | https://www.apple.com/uk/newsroom/2026/08/apple-announces-changes-for-apps-in-the-european-union/ (UE au 01/10/2026 : 26 % en achat intégré, 15 % en tarif réduit) ; règles américaines en cours | « De l'ordre de 15 à 30 % selon les cas » reste juste |
| Biens physiques vs numériques | Volatil (non revérifié) | Pas de source officielle consultée | Aucune |
| Frais des comptes développeur | OK | 99 $/an chez Apple, 25 $ une fois chez Google : sources secondaires (https://splitmetrics.com/blog/google-play-apple-app-store-fees/). Pages officielles non consultées | Le module ne cite pas de montant (« annuels / ponctuels ») : juste |
| Tests obligatoires sur Google Play | OK | https://support.google.com/googleplay/android-developer/answer/14151465 (12 testeurs pendant 14 jours pour les comptes personnels créés après le 13/11/2023) | « Des tests préalables peuvent être exigés » : juste |
| Délais de validation, politique de confidentialité, connexion Google/Apple | Volatil (non revérifié) | Pas de source consultée | Aucune |
| Tarifs fictifs | OK | Fictifs | Aucune |

## m13 Paiements

| Point | Verdict | Source | Correction / note |
|---|---|---|---|
| Tarifs des prestataires (fictifs) | OK | https://stripe.com/fr/pricing ; https://www.shopify.com/fr/tarifs (Shopify Payments Basic : 1,5 % + 0,25 €) | Les exemples (1,5 % + 0,25 €, 2,9 % + 0,30 €) restent crédibles |
| Délais de versement | OK | https://support.stripe.com/questions/waiting-period-for-first-payout-on-stripe ; https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries/france/payouts | Aucune |
| Shopify Payments selon le pays, frais si prestataire tiers | OK | https://help.shopify.com/en/manual/payments/shopify-payments/supported-countries (France, Belgique, Suisse, Canada) ; frais tiers de 2 % sur Basic : https://www.shopify.com/fr/tarifs | Aucune |
| Bancontact et TWINT | OK | https://www.twint.ch/en/press/more-than-6-million-people-use-twint/ ; https://www.adyen.com/payment-methods/bancontact | Aucune |
| Paiement fractionné | **Corrigé** + volatil | https://www.service-public.gouv.fr/particuliers/actualites/A18451 (réforme du crédit à la consommation au 20/11/2026, inclut le paiement fractionné ou différé) | Carte m13-l04 : « est encadré (information sur le crédit) » → « depuis le 20 novembre 2026, relève en principe des règles du crédit à la consommation » |
| DSP2, exemptions, 3D Secure | Volatil | DSP2 toujours en vigueur ; PSD3/PSR en cours d'adoption : https://www.nortonrosefulbright.com/en/knowledge/publications/cedd39c6/psd3-and-psr-from-provisional-agreement-to-2026-readiness | Aucune |
| Seuils et frais de litige | Volatil | Visa VAMP à 1,5 % depuis avril 2026 : https://chargebacks911.com/knowledge-base/visas-chargeback-monitoring-program/ ; Stripe à 20 € par litige : https://stripe.com/fr/pricing | Le texte reste général : juste |
| Frais rendus ou non en cas de remboursement | OK | https://stripe.com/fr/pricing (frais de traitement initiaux non restitués) | « Ça dépend des prestataires » : juste |
| Rétractation de 14 jours et exceptions | OK + **ajout** | https://www.service-public.gouv.fr/particuliers/vosdroits/F10485 ; https://www.quechoisir.org/actualite-achats-en-ligne-les-sites-doivent-desormais-proposer-un-bouton-de-retractation-n177246/ | Carte « page Retours » : ajout « depuis juin 2026, ton site doit aussi proposer une fonction de rétractation en ligne » |
| TVA à 20 %, franchise, mention | Volatil | Voir m02 (CIBS en 2027) | Le module ne cite pas le texte de la mention : pas de changement |
| Seuil OSS de 10 000 € | OK | https://www.impots.gouv.fr/professionnel/suis-je-concerne-0 | Le module dit « au-delà d'un certain seuil » : juste |
| Facturation électronique | **Corrigé** + volatil | https://economie.gouv.fr/tout-savoir-sur-la-facturation-electronique-pour-les-entreprises ; https://entreprendre.service-public.gouv.fr/actualites/A18953 | Carte m13-l08 : ajout « depuis septembre 2026, toute entreprise doit pouvoir recevoir des factures électroniques ; les petites devront les émettre dès septembre 2027 » |

---

## À faire ensuite

1. **Avant mi-2028** : remplacer « art. 293 B du CGI » par la référence du CIBS dans m02 (carte TVA, m02-l05-e04, m02-l05-e05, m02-g01, m02-q05), une fois l'article confirmé sur impots.gouv.fr ou bofip.
2. Faire relire par un juriste les ajouts sur la fonction de rétractation (m02, m10, m13) et sur le paiement fractionné (m13).
3. Traiter les points « non revérifié en 2026-12 » lors d'une prochaine passe.
