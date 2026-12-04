// Cycle de vie RevenueCat : identité (id Supabase ou anonyme), droits rafraîchis et poussés par le SDK.
import { AppState } from "react-native";

import { useAccount } from "../../store/accountStore";
import { useEntitlements } from "../../store/entitlementsStore";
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

  // Configure le SDK avec l'utilisateur connu (ou anonyme), puis lit les droits.
  void purchases
    .identify(useAccount.getState().userId)
    .then((customer) => (customer ? apply(customer) : refresh()))
    .catch(warnInDev);

  // Connexion / déconnexion Supabase -> logIn / logOut RevenueCat.
  const unsubscribeAccount = useAccount.subscribe((state, previous) => {
    if (state.userId === previous.userId) return;
    void purchases
      .identify(state.userId)
      .then((customer) => customer && apply(customer))
      .catch(warnInDev);
  });
  const unsubscribeSdk = purchases.subscribe(apply);
  const appState = AppState.addEventListener("change", (status) => {
    if (status === "active") refresh();
  });

  return () => {
    unsubscribeAccount();
    unsubscribeSdk();
    appState.remove();
  };
}
