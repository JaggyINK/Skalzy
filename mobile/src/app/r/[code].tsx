import { Redirect, useLocalSearchParams } from "expo-router";
import { useEffect } from "react";

import { codeFromLink } from "../../lib/referral";
import { useEntitlements } from "../../store/entitlementsStore";
import { useSettings } from "../../store/settingsStore";

/**
 * Lien de parrainage skalzy.app/r/<code> (ou skalzy://r/<code>) : préremplit le code
 * puis renvoie vers l'onboarding (nouvel utilisateur) ou l'écran de parrainage.
 * TODO(universal links) : déclarer applinks:skalzy.app dans associatedDomains + apple-app-site-association.
 */
export default function ReferralLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const onboarded = useSettings((s) => s.onboarded);
  const redeemedCode = useEntitlements((s) => s.redeemedCode);
  const setPending = useEntitlements((s) => s.setPendingReferralCode);
  const parsed = code ? codeFromLink(code) : null;

  useEffect(() => {
    if (parsed && !redeemedCode) setPending(parsed);
  }, [parsed, redeemedCode, setPending]);

  return <Redirect href={onboarded ? "/referral" : "/onboarding"} />;
}
