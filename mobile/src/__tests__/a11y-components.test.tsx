import { fireEvent, render, screen } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import { Button } from "../components/Button";
import { ChoiceTile } from "../components/ChoiceTile";
import { Icon, IconText, isIconName } from "../components/Icon";
import { IconButton } from "../components/IconButton";
import { ProgressBar } from "../components/ProgressBar";
import { SegmentedControl } from "../components/SegmentedControl";
import { StatPill } from "../components/StatPill";
import { Txt } from "../components/Txt";
import { moveItem } from "../features/lesson/engine/shuffle";
import { withoutEmoji } from "../lib/alerts";
import { useSettings } from "../store/settingsStore";
import { DARK_THEMES, THEMES } from "../theme/themes";
import { FONT_SCALE, HIT } from "../theme/tokens";
import { resolveScheme } from "../theme/useTheme";

jest.mock("@react-native-async-storage/async-storage", () =>
  jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);
jest.mock("expo-audio", () => ({
  createAudioPlayer: () => ({ play: jest.fn(), seekTo: jest.fn(() => Promise.resolve()), remove: jest.fn(), volume: 1 }),
  setAudioModeAsync: () => Promise.resolve(),
}));
jest.mock("expo-haptics", () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  selectionAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: "light", Medium: "medium" },
  NotificationFeedbackType: { Success: "success", Warning: "warning", Error: "error" },
}));
// Mock minimal de Reanimated : les composants testés n'utilisent que des valeurs partagées et des styles animés.
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual("react-native");
  const shared = <T,>(value: T) => ({ value, get: () => value, set: (v: T) => void v });
  const identity = <T,>(value: T) => value;
  return {
    __esModule: true,
    default: { View },
    useSharedValue: shared,
    useAnimatedStyle: (fn: () => object) => fn(),
    withTiming: identity,
    withSpring: identity,
  };
});
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));

const flat = (style: unknown) => StyleSheet.flatten(style as never) ?? {};

beforeEach(() => {
  useSettings.setState({ themeId: "menthe", appearance: "auto", soundsEnabled: false });
});

describe("Button", () => {
  it("est un bouton nommé, avec une cible d'au moins 44 pt", async () => {
    const onPress = jest.fn();
    await render(<Button label="Vrai" icon="check" accessibilityHint="Répond vrai" onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Vrai" });
    expect(button.props.accessibilityHint).toBe("Répond vrai");
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    // Hauteur de la face du bouton : premier ancêtre du libellé qui fixe une hauteur minimale.
    let node = screen.getByText("Vrai").parent;
    while (node && flat(node.props.style).minHeight === undefined) node = node.parent;
    expect(flat(node?.props.style).minHeight).toBeGreaterThanOrEqual(HIT);
  });

  it("annonce l'état désactivé et n'appelle rien", async () => {
    const onPress = jest.fn();
    await render(<Button label="Valider" disabled onPress={onPress} />);
    const button = screen.getByRole("button", { name: "Valider" });
    expect(button.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });

  it("plafonne la taille de texte dynamique du libellé", async () => {
    await render(<Button label="Continuer" onPress={() => undefined} />);
    expect(screen.getByText("Continuer").props.maxFontSizeMultiplier).toBeLessThanOrEqual(FONT_SCALE.body);
  });
});

describe("ChoiceTile", () => {
  it("expose son état sélectionné et ses actions VoiceOver", async () => {
    const onAction = jest.fn();
    await render(
      <ChoiceTile
        label="Étape 2"
        state="selected"
        accessibilityActions={[{ name: "moveUp", label: "Monter" }]}
        onAccessibilityAction={onAction}
      />,
    );
    const tile = screen.getByRole("button", { name: "Étape 2" });
    expect(tile.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    expect(tile.props.accessibilityActions).toEqual([{ name: "moveUp", label: "Monter" }]);
    await fireEvent(tile, "accessibilityAction", { nativeEvent: { actionName: "moveUp" } });
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});

describe("IconButton", () => {
  it("fait 44 × 44 pt et porte un libellé", async () => {
    await render(<IconButton symbol="xmark" onPress={() => undefined} accessibilityLabel="Fermer" />);
    const button = screen.getByRole("button", { name: "Fermer" });
    const style = flat(typeof button.props.style === "function" ? button.props.style({ pressed: false }) : button.props.style);
    expect(style.width).toBeGreaterThanOrEqual(HIT);
    expect(style.height).toBeGreaterThanOrEqual(HIT);
  });

  it("annonce l'état désactivé", async () => {
    const onPress = jest.fn();
    await render(<IconButton symbol="chevron.up" onPress={onPress} accessibilityLabel="Monter" disabled />);
    const button = screen.getByRole("button", { name: "Monter" });
    expect(button.props.accessibilityState).toEqual(expect.objectContaining({ disabled: true }));
  });
});

describe("SegmentedControl", () => {
  it("est un groupe radio dont chaque option fait au moins 44 pt", async () => {
    const onChange = jest.fn();
    await render(
      <SegmentedControl
        options={[
          { id: "auto", label: "Automatique" },
          { id: "dark", label: "Sombre" },
        ]}
        value="auto"
        onChange={onChange}
        accessibilityLabel="Apparence"
      />,
    );
    const auto = screen.getByRole("radio", { name: "Automatique" });
    expect(auto.props.accessibilityState).toEqual(expect.objectContaining({ selected: true }));
    const dark = screen.getByRole("radio", { name: "Sombre" });
    expect(flat(dark.props.style).minHeight).toBeGreaterThanOrEqual(HIT);
    await fireEvent.press(dark);
    expect(onChange).toHaveBeenCalledWith("dark");
  });
});

describe("StatPill, ProgressBar, Txt", () => {
  it("StatPill est lu en une seule phrase et reste compact en très grand texte", async () => {
    await render(<StatPill icon="flame" value={4} color="#FF9F1C" accessibilityLabel="Série : 4 jours" />);
    expect(screen.getByLabelText("Série : 4 jours")).toBeTruthy();
    expect(screen.getByText("4").props.maxFontSizeMultiplier).toBe(FONT_SCALE.compact);
  });

  it("ProgressBar annonce sa valeur", async () => {
    await render(<ProgressBar value={0.42} accessibilityLabel="Niveau 3" />);
    const bar = screen.getByRole("progressbar", { name: "Niveau 3" });
    expect(bar.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 42 });
  });

  it("Txt prend la couleur du thème sombre quand le profil le demande", async () => {
    useSettings.setState({ appearance: "dark" });
    await render(<Txt>Bonjour</Txt>);
    expect(flat(screen.getByText("Bonjour").props.style).color).toBe(DARK_THEMES.menthe.colors.ink);
  });

  it("Txt reste clair en mode « Clair »", async () => {
    useSettings.setState({ appearance: "light", themeId: "corail" });
    await render(<Txt>Bonjour</Txt>);
    expect(flat(screen.getByText("Bonjour").props.style).color).toBe(THEMES.corail.colors.ink);
  });
});

describe("apparence et réordonnancement", () => {
  it("resolveScheme suit iOS en automatique", () => {
    expect(resolveScheme("auto", "dark")).toBe("dark");
    expect(resolveScheme("auto", "light")).toBe("light");
    expect(resolveScheme("auto", null)).toBe("light");
    expect(resolveScheme("light", "dark")).toBe("light");
    expect(resolveScheme("dark", "light")).toBe("dark");
  });

  it("moveItem monte et descend un élément sans toucher l'original", () => {
    const items = ["a", "b", "c"];
    expect(moveItem(items, 2, 1)).toEqual(["a", "c", "b"]);
    expect(moveItem(items, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(items, 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(items, 5, 0)).toEqual(["a", "b", "c"]);
    expect(items).toEqual(["a", "b", "c"]);
  });
});

describe("Icon (icônes 3D maison)", () => {
  it("est décorative par défaut : masquée pour VoiceOver", async () => {
    await render(<Icon name="flame" />);
    expect(screen.queryByRole("image")).toBeNull();
  });

  it("devient une image nommée avec un libellé, taille 20 par défaut", async () => {
    await render(<Icon name="gem" accessibilityLabel="Gemmes" />);
    const image = screen.getByLabelText("Gemmes");
    expect(image.props.accessibilityRole).toBe("image");
    expect(flat(image.props.style)).toMatchObject({ width: 20, height: 20 });
  });

  it("IconText garde le texte lisible et l'icône silencieuse", async () => {
    await render(<IconText icon="lightbulb" variant="label">À savoir</IconText>);
    expect(screen.getByText("À savoir")).toBeTruthy();
    expect(screen.queryByRole("image")).toBeNull();
  });

  it("isIconName et withoutEmoji", () => {
    expect(isIconName("league-7-diamond")).toBe(true);
    expect(isIconName("🔥")).toBe(false);
    expect(withoutEmoji("Gel de série utilisé 🧊")).toBe("Gel de série utilisé");
    expect(withoutEmoji("Attention ⚠️ ici")).toBe("Attention ici");
    expect(withoutEmoji("1 révision. +10 💎 pour toi !")).toBe("1 révision. +10 gemmes pour toi !");
  });
});
