// Cycle de vie RevenueCat : identité (id Supabase ou anonyme), droits rafraîchis et poussés par le SDK.
import { AppState } from "react-native";

import { useAccount } from "../../store/accountStore";
import { useEntitlements } from "../../store/entitlementsStore";
import { supabase } from "../supabase/client";
import { syncEngine } from "../sync";
import { claimGuestPurchases } from "./claim";
import { purchases, warnInDev } from "./index";

/** À appeler une fois les stores réhydratés. Renvoie la fonction de nettoyage. */
export function startPurchasesSession(): () => void {
  // Mock : l'état Pro simulé reste celui du store local.
  if (purchases.source !== "revenuecat") return () => {};
  const apply = useEntitlements.getState().applyCustomerInfo;

  const refresh = () => {
    void purchases
      .getCustomerInfo()
      .then((customer) => customer && apply(customer))
      .catch(warnInDev);
  };

  // Invité devenu compte : relier l'id anonyme RevenueCat (achats faits sans compte), puis les livrer.
  // Le drapeau persiste tant que ce n'est pas fait : une coupure réseau ne fait plus perdre un achat payé.
  let linked = false;
  const claim = () => {
    if (!supabase || !useAccount.getState().userId) return;
    const client = supabase;
    void claimGuestPurchases({
      invoke: () => client.functions.invoke("claim-purchases", { body: {} }),
      onDelivered: () => syncEngine.request(),
    }).then((delivered) => {
      if (delivered !== null) useAccount.getState().setGuestLinkPending(false);
    });
  };
  const linkGuest = () => {
    const { userId, guestLinkPending } = useAccount.getState();
    if (!userId || !guestLinkPending) return;
    if (linked) return claim();
    void purchases
      .identify(userId, { linkGuest: true })
      .then((customer) => {
        if (!customer) return refresh();
        apply(customer);
        linked = true;
        claim();
      })
      .catch(warnInDev);
  };

  // Configure le SDK avec l'utilisateur connu (ou anonyme), puis lit les droits.
  const start = useAccount.getState();
  if (start.userId && start.guestLinkPending) linkGuest();
  else {
    void purchases
      .identify(start.userId)
      .then((customer) => (customer ? apply(customer) : refresh()))
      .catch(warnInDev);
  }

  // Connexion / déconnexion Supabase -> logIn / logOut RevenueCat.
  const unsubscribeAccount = useAccount.subscribe((state, previous) => {
    if (state.userId === previous.userId) return;
    linked = false;
    if (previous.userId === null && state.userId !== null && purchases.source === "revenuecat") {
      useAccount.getState().setGuestLinkPending(true);
      return linkGuest();
    }
    void purchases
      .identify(state.userId)
      .then((customer) => customer && apply(customer))
      .catch(warnInDev);
  });
  const unsubscribeSdk = purchases.subscribe(apply);
  const appState = AppState.addEventListener("change", (status) => {
    if (status !== "active") return;
    refresh();
    linkGuest();
  });

  return () => {
    unsubscribeAccount();
    unsubscribeSdk();
    appState.remove();
  };
}
