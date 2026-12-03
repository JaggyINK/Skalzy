import { type Href, Redirect } from "expo-router";
import { useState } from "react";

import { applyDevLivesScenario } from "../features/lives/devScenarios";
import { useSettings } from "../store/settingsStore";

/** Route de démarrage forcée, en développement uniquement (captures d'écran, démo). */
const DEV_ROUTE = __DEV__ ? process.env.EXPO_PUBLIC_DEV_ROUTE : undefined;
/** État des vies forcé en développement : empty | energy | pack. */
const DEV_LIVES = __DEV__ ? process.env.EXPO_PUBLIC_DEV_LIVES : undefined;

export default function Index() {
  const onboarded = useSettings((s) => s.onboarded);
  useState(() => DEV_LIVES && applyDevLivesScenario(DEV_LIVES));
  if (DEV_ROUTE) return <Redirect href={DEV_ROUTE as Href} />;
  return <Redirect href={onboarded ? "/learn" : "/onboarding"} />;
}
