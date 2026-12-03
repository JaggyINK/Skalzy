import { type Href, Redirect } from "expo-router";
import { useState } from "react";

import { applyDevAlertsScenario } from "../features/alerts/devAlerts";
import { applyDevLivesScenario } from "../features/lives/devScenarios";
import { applyDevMotivationScenario } from "../features/motivation/devMotivation";
import { applyDevSocialScenario } from "../features/social/devSocial";
import { useSettings } from "../store/settingsStore";

/** Route de démarrage forcée, en développement uniquement (captures d'écran, démo). */
const DEV_ROUTE = __DEV__ ? process.env.EXPO_PUBLIC_DEV_ROUTE : undefined;
/** État des vies forcé en développement : empty | energy | pack. */
const DEV_LIVES = __DEV__ ? process.env.EXPO_PUBLIC_DEV_LIVES : undefined;
/** Journal d'alertes de démonstration : demo. */
const DEV_ALERTS = __DEV__ ? process.env.EXPO_PUBLIC_DEV_ALERTS : undefined;
/** Motivation de démonstration : demo | chest | frozen | lost. */
const DEV_MOTIVATION = __DEV__ ? process.env.EXPO_PUBLIC_DEV_MOTIVATION : undefined;
/** Ligue et amis de démonstration : league | promoted | relegated | outside. */
const DEV_SOCIAL = __DEV__ ? process.env.EXPO_PUBLIC_DEV_SOCIAL : undefined;

export default function Index() {
  const onboarded = useSettings((s) => s.onboarded);
  useState(() => DEV_LIVES && applyDevLivesScenario(DEV_LIVES));
  useState(() => DEV_ALERTS && applyDevAlertsScenario(DEV_ALERTS));
  useState(() => DEV_MOTIVATION && applyDevMotivationScenario(DEV_MOTIVATION));
  useState(() => DEV_SOCIAL && applyDevSocialScenario(DEV_SOCIAL));
  if (DEV_ROUTE) return <Redirect href={DEV_ROUTE as Href} />;
  return <Redirect href={onboarded ? "/learn" : "/onboarding"} />;
}
