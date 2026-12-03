// Outils de test : visibles seulement en développement ou avec EXPO_PUBLIC_TEST_TOOLS=1,
// jamais dans un build de production sans cette variable. Le Pro simulé et l'ouverture des modules
// ne s'appliquent que quand les outils sont disponibles.
import { moduleAccess } from "../lib/freemium";
import { isProAt, isTestProActive } from "../lib/pro";
import { areTestToolsEnabled } from "../lib/testTools";
import { areModulesUnlockedForTests } from "../store/entitlementsStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

const NOW = 1_700_000_000_000;

/** Recharge lib/testTools.ts comme dans un bundle construit avec `isDev` et la variable donnée. */
function enabledInBuild(isDev: boolean, flag: string | undefined): boolean {
  const g = globalThis as { __DEV__?: boolean };
  const previousDev = g.__DEV__;
  const previousFlag = process.env.EXPO_PUBLIC_TEST_TOOLS;
  g.__DEV__ = isDev;
  if (flag === undefined) delete process.env.EXPO_PUBLIC_TEST_TOOLS;
  else process.env.EXPO_PUBLIC_TEST_TOOLS = flag;
  try {
    let enabled = true;
    // Registre de modules isolé : le module est réévalué avec ce __DEV__ et cette variable.
    jest.isolateModules(() => {
      enabled = jest.requireActual<typeof import("../lib/testTools")>("../lib/testTools").TEST_TOOLS_ENABLED;
    });
    return enabled;
  } finally {
    g.__DEV__ = previousDev;
    if (previousFlag === undefined) delete process.env.EXPO_PUBLIC_TEST_TOOLS;
    else process.env.EXPO_PUBLIC_TEST_TOOLS = previousFlag;
  }
}

describe("visibilité des Outils de test", () => {
  it("développement : toujours visibles", () => {
    expect(areTestToolsEnabled({ isDev: true, flag: undefined })).toBe(true);
    expect(areTestToolsEnabled({ isDev: true, flag: "0" })).toBe(true);
  });

  it("build de production : visibles seulement avec EXPO_PUBLIC_TEST_TOOLS=1", () => {
    expect(areTestToolsEnabled({ isDev: false, flag: "1" })).toBe(true);
    expect(areTestToolsEnabled({ isDev: false, flag: " 1 " })).toBe(true);
    for (const flag of [undefined, "", "0", "true", "yes", "01", "2"]) {
      expect(areTestToolsEnabled({ isDev: false, flag })).toBe(false);
    }
  });

  it("constante lue au chargement : jamais en production sans la variable", () => {
    expect(enabledInBuild(false, undefined)).toBe(false);
    expect(enabledInBuild(false, "0")).toBe(false);
    expect(enabledInBuild(false, "1")).toBe(true);
    expect(enabledInBuild(true, undefined)).toBe(true);
  });
});

describe("Pro (test) et modules ouverts : seulement quand les outils sont disponibles", () => {
  const free = { proPurchased: false, proUntil: null };

  it("le Pro simulé compte comme Pro avec les outils", () => {
    expect(isProAt({ ...free, testPro: true }, NOW, true)).toBe(true);
    expect(isTestProActive({ testPro: true }, true)).toBe(true);
    expect(isProAt({ ...free, testPro: false }, NOW, true)).toBe(false);
  });

  it("sans les outils (production), le flag local est ignoré", () => {
    expect(isProAt({ ...free, testPro: true }, NOW, false)).toBe(false);
    expect(isTestProActive({ testPro: true }, false)).toBe(false);
    // Le vrai Pro n'est pas touché.
    expect(isProAt({ proPurchased: true, proUntil: null, testPro: true }, NOW, false)).toBe(true);
  });

  it("modules débloqués pour les tests : ignorés sans les outils", () => {
    expect(areModulesUnlockedForTests({ testModulesUnlocked: true }, true)).toBe(true);
    expect(areModulesUnlockedForTests({ testModulesUnlocked: true }, false)).toBe(false);
    const started = ["m01", "m02", "m03"];
    expect(moduleAccess("m04", started, areModulesUnlockedForTests({ testModulesUnlocked: true }, true))).toBe("open");
    expect(moduleAccess("m04", started, areModulesUnlockedForTests({ testModulesUnlocked: true }, false))).toBe("paywall");
  });
});
