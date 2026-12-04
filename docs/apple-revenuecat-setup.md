# Apple + RevenueCat : mettre en place les achats de Skalzy

Ordre à respecter : **Apple Developer → App Store Connect → RevenueCat**. RevenueCat ne fait que lire
ce qui existe chez Apple : si les produits n'existent pas chez Apple, il ne peut rien vendre.

> Tu n'as **pas** besoin de créer de certificats à la main : EAS Build (le service de build d'Expo) les
> crée et les gère tout seul au premier build.

## Les identifiants à utiliser (à recopier exactement)

| Quoi | Identifiant | Type Apple | Prix |
|---|---|---|---|
| App | `app.skalzy.ios` | Bundle ID | — |
| Pro mensuel | `app.skalzy.ios.pro.monthly` | Abonnement auto-renouvelable | 9,99 € |
| Pro annuel | `app.skalzy.ios.pro.yearly` | Abonnement auto-renouvelable | 59,99 € + essai gratuit 7 jours |
| 5 vies | `app.skalzy.ios.hearts5` | Consommable | 0,99 € |
| Vies illimitées 24 h | `app.skalzy.ios.unlimited24h` | Consommable | 3,99 € |
| Vies illimitées 7 jours | `app.skalzy.ios.unlimited7d` | Consommable | 6,99 € |
| 500 gemmes | `app.skalzy.ios.gems500` | Consommable | 0,99 € |
| 1 500 gemmes | `app.skalzy.ios.gems1500` | Consommable | 2,99 € |
| 4 000 gemmes | `app.skalzy.ios.gems4000` | Consommable | 6,99 € |

Pas d'offre « à vie » (lifetime) : elle n'est pas dans le modèle économique.
Le pack **15 vies** (`app.skalzy.ios.hearts15`) est **abandonné** (jamais soumis à Apple) : à supprimer dans
App Store Connect et dans RevenueCat s'il y a été importé.
Les anciens identifiants `energy24h` et `energy7d` ont été supprimés chez Apple et ne sont plus réutilisables : les vies illimitées utilisent `unlimited24h` et `unlimited7d` ;
seuls les noms affichés deviennent « Vies illimitées 24 h » et « Vies illimitées 7 jours ».

---

## Étape 1 : l'identifiant de l'app (developer.apple.com) — 5 min

1. https://developer.apple.com/account/resources/identifiers/list → bouton **+**.
2. Choisis **App IDs** → **Continue** → type **App** → **Continue**.
3. **Description** : `Skalzy` · **Bundle ID** : **Explicit** → `app.skalzy.ios`.
4. Dans **Capabilities**, coche :
   - **Sign In with Apple** (garde « Enable as a primary App ID »),
   - **Push Notifications**.
   (« In-App Purchase » est inclus d'office.)
5. **Continue** → **Register**.

## Étape 2 : créer l'app dans App Store Connect — 5 min

1. https://appstoreconnect.apple.com → **Apps** → **+** → **New App**.
2. Plateforme **iOS** · Nom **Skalzy** (s'il est déjà pris sur l'App Store, essaie « Skalzy : apprends l'e-commerce »)
   · Langue principale **French** · Bundle ID **app.skalzy.ios** · SKU `skalzy-ios` · Accès **Full Access**.
3. **Create**.

## Étape 3 : les contrats et la banque — obligatoire pour vendre — 15 min

App Store Connect → **Business** (ou **Agreements, Tax, and Banking**) :

1. Accepte le contrat **Paid Apps**.
2. Renseigne ton **compte bancaire** (IBAN).
3. Remplis les **formulaires fiscaux** (pour un résident français : le formulaire **W-8BEN** côté US).

Tant que ce contrat n'est pas « Active », les achats ne marchent pas, même en test.

## Étape 4 : créer les produits dans App Store Connect — 20 min

Ouvre l'app Skalzy dans App Store Connect.

**Abonnements** : menu **Monetization → Subscriptions** :
1. **Create** un **Subscription Group** nommé `Skalzy Pro`.
2. Dans ce groupe, crée 2 abonnements :
   - Reference name `Pro mensuel` · Product ID `app.skalzy.ios.pro.monthly` · durée **1 month** · prix **9,99 €**.
   - Reference name `Pro annuel` · Product ID `app.skalzy.ios.pro.yearly` · durée **1 year** · prix **59,99 €**.
     Puis **Subscription Prices → Introductory Offers** → **Free** pendant **1 week** (= 7 jours d'essai).
3. Pour chacun : ajoute une **localisation française** (nom affiché + description courte) et une capture
   d'écran du paywall (demandée pour la review ; tu peux la faire plus tard).

**Packs** : menu **Monetization → In-App Purchases** → **+** → type **Consumable**, 6 au total :
`app.skalzy.ios.hearts5` (0,99 €), `app.skalzy.ios.unlimited24h` (3,99 €), `app.skalzy.ios.unlimited7d` (6,99 €),
`app.skalzy.ios.gems500` (0,99 €), `app.skalzy.ios.gems1500` (2,99 €), `app.skalzy.ios.gems4000` (6,99 €),
chacun avec une localisation française et anglaise (textes : `docs/app-store-connect-fiche.md`, section C).

Anciens packs `15 vies`, `energy24h` et `energy7d` : à supprimer. Apple ne réutilise jamais un identifiant,
même supprimé : c'est pour cela que les vies illimitées utilisent `unlimited24h` et `unlimited7d`.

## Étape 5 : la clé qui relie Apple à RevenueCat — 5 min

App Store Connect → **Users and Access** → **Integrations** → **In-App Purchase** → **Generate In-App Purchase Key**
(nom : `RevenueCat`). Télécharge le fichier `.p8` (**téléchargeable une seule fois** : range-le en lieu sûr)
et note le **Key ID** et l'**Issuer ID** affichés sur la page.

⚠️ Ce fichier `.p8` est **secret** : tu le donnes à RevenueCat (étape 6), jamais à personne d'autre, et il ne va
ni dans l'app ni sur GitHub.

## Étape 6 : RevenueCat — 10 min

Tu as déjà commencé l'assistant. Réglages à appliquer :

1. **Entitlement** : garde le nom `Skalzy Pro`, et mets l'**identifier** `pro` (c'est ce que l'app vérifie).
2. **Offering par défaut** : garde **Monthly** et **Yearly**, **supprime Lifetime**.
3. **Apps** → ajoute une app **App Store** : Bundle ID `app.skalzy.ios`, puis dans **In-app purchase key
   configuration** : envoie le `.p8`, le Key ID et l'Issuer ID de l'étape 5.
4. **Products** → **Import** depuis App Store Connect : tu dois voir les 8 produits (2 abonnements, 6 packs).
   Si `app.skalzy.ios.hearts15` a été importé avant, supprime-le.
5. Attache `app.skalzy.ios.pro.monthly` et `app.skalzy.ios.pro.yearly` à l'entitlement `skalzy_pro`, et place-les
   dans l'offering par défaut (packages **Monthly** et **Annual**).
   Les 6 packs (vies, vies illimitées, gemmes) **ne sont pas** attachés à l'entitlement : ce sont des consommables.
   Le webhook Supabase (`revenuecat-webhook`) crédite les vies, les vies illimitées et les gemmes à chaque achat,
   et les retire en cas de remboursement (migration 0003 requise pour les gemmes).
6. **API keys** → copie la clé publique iOS (elle commence par `appl_…`) et envoie-la-moi :
   celle-là est **publique**, elle va dans l'app (`EXPO_PUBLIC_REVENUECAT_API_KEY` dans `mobile/.env.local`).

## Étape 7 : tester sans payer

App Store Connect → **Users and Access** → **Sandbox** → **Testers** → crée un testeur (une adresse email
qui n'est pas déjà un compte Apple). Sur l'iPhone de test : **Réglages → App Store → Compte Sandbox**.
Les achats faits avec ce compte sont gratuits.

---

## Annexe : textes à copier-coller (localisation française)

Apple limite le **nom affiché à 30 caractères** et la **description à 45 caractères**.

| Product ID | Nom affiché | Description |
|---|---|---|
| `app.skalzy.ios.pro.monthly` | Skalzy Pro – mensuel | Tous les modules et des vies illimitées |
| `app.skalzy.ios.pro.yearly` | Skalzy Pro – annuel | Tout Skalzy, 7 jours offerts puis 59,99 €/an |
| `app.skalzy.ios.hearts5` | 5 vies | 5 vies pour continuer ta leçon |
| `app.skalzy.ios.unlimited24h` | Vies illimitées 24 h | Aucune vie perdue pendant 24 heures |
| `app.skalzy.ios.unlimited7d` | Vies illimitées 7 jours | Aucune vie perdue pendant 7 jours |
| `app.skalzy.ios.gems500` | 500 gemmes | 500 gemmes pour la boutique de Puffy |
| `app.skalzy.ios.gems1500` | 1 500 gemmes | 1 500 gemmes pour tenues et gels de série |
| `app.skalzy.ios.gems4000` | 4 000 gemmes | 4 000 gemmes, le pack le plus généreux |

Textes anglais, remarques pour la vérification et images : `docs/app-store-connect-fiche.md`, section C.

Nom du groupe d'abonnements (localisation) : **Skalzy Pro**.
