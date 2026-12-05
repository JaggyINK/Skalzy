#!/usr/bin/env node
// Garde-fou lancé par EAS avant chaque build (script « eas-build-pre-install » de package.json).
// Un build qui part vers l'App Store ne doit jamais : tourner sans vraie clé RevenueCat (achats impossibles),
// ni embarquer les outils de test (Pro et gemmes simulés). En cas d'erreur, le build s'arrête tout de suite.
const profile = process.env.EAS_BUILD_PROFILE;
if (!profile) process.exit(0); // build local ou hors EAS : rien à vérifier

const errors = [];
const storeProfiles = ["production", "testflight"];
if (storeProfiles.includes(profile)) {
  if (!(process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? "").startsWith("appl_")) {
    errors.push("EXPO_PUBLIC_REVENUECAT_API_KEY doit être la clé App Store « appl_… » (variable EAS de l'environnement production).");
  }
  for (const name of ["EXPO_PUBLIC_SUPABASE_URL", "EXPO_PUBLIC_SUPABASE_ANON_KEY"]) {
    if (!process.env[name]) errors.push(`${name} manquante (variables EAS de l'environnement production).`);
  }
}
if (profile === "production" && process.env.EXPO_PUBLIC_TEST_TOOLS === "1") {
  errors.push("Les outils de test sont activés sur le profil production (EXPO_PUBLIC_TEST_TOOLS doit valoir 0).");
}

if (errors.length > 0) {
  console.error(`\n[skalzy] Build « ${profile} » refusé :\n- ${errors.join("\n- ")}\n`);
  process.exit(1);
}
console.log(`[skalzy] Build « ${profile} » : configuration vérifiée.`);
