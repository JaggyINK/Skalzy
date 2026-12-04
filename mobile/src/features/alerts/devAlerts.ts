// Journal d'alertes de démonstration (EXPO_PUBLIC_DEV_ALERTS=demo), pour les captures. Jamais en production.
import { useAlerts } from "../../store/alertsStore";

export function applyDevAlertsScenario(scenario: string) {
  if (scenario !== "demo") return;
  const now = Date.now();
  const min = 60_000;
  useAlerts.setState({ alerts: [], knownIds: [] });
  useAlerts.getState().push([
    { id: "dev-referral", kind: "referral", title: "Un filleul s'est inscrit", body: "+1 jour de Skalzy Pro pour toi. Merci de faire grandir la bande !", at: now - 4 * min, path: "/referral" },
    { id: "dev-badge", kind: "badge", title: "Badge « Gardien du cash » gagné", body: "Quiz du module « Budget de lancement » réussi. Bien joué !", at: now - 2 * 60 * min, path: "/profile" },
    { id: "dev-hearts", kind: "heartsRefilled", title: "Vies rechargées", body: "Tes 5 vies sont de retour. Puffy est regonflé à bloc !", at: now - 5 * 60 * min, path: "/learn" },
    { id: "dev-energy", kind: "energyEnded", title: "Vies illimitées terminées", body: "Tes vies illimitées sont finies. Tes vies normales reprennent le relais.", at: now - 26 * 60 * min, path: "/paywall" },
  ]);
  // Les deux plus anciennes sont déjà lues.
  useAlerts.setState((s) => ({ alerts: s.alerts.map((a, i) => (i >= 2 ? { ...a, read: true } : a)) }));
}
