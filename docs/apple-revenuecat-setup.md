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
| 15 vies | `app.skalzy.ios.hearts15` | Consommable | 2,49 € |
| Énergie 24 h | `app.skalzy.ios.energy24h` | Consommable | 1,99 € |
| Énergie 7 jours | `app.skalzy.ios.energy7d` | Consommable | 4,99 € |

Pas d'offre « à vie » (lifetime) : elle n'est pas dans le modèle économique.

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

**Packs** : menu **Monetization → In-App Purchases** → **+** → type **Consumable**, 4 fois :
`app.skalzy.ios.hearts5` (0,99 €), `app.skalzy.ios.hearts15` (2,49 €), `app.skalzy.ios.energy24h` (1,99 €),
`app.skalzy.ios.energy7d` (4,99 €), chacun avec une localisation française.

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
4. **Products** → **Import** depuis App Store Connect : tu dois voir les 6 produits.
5. Attache `app.skalzy.ios.pro.monthly` et `app.skalzy.ios.pro.yearly` à l'entitlement `pro`, et place-les
   dans l'offering par défaut (packages **Monthly** et **Annual**).
   Les 4 packs (vies, énergie) **ne sont pas** attachés à l'entitlement : ce sont des consommables.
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
| `app.skalzy.ios.hearts15` | 15 vies | 15 vies, le pack malin |
| `app.skalzy.ios.energy24h` | Énergie 24 h | Vies illimitées pendant 24 heures |
| `app.skalzy.ios.energy7d` | Énergie 7 jours | Vies illimitées pendant 7 jours |

Nom du groupe d'abonnements (localisation) : **Skalzy Pro**.
