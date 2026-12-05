import { SymbolView } from "expo-symbols";
import { type ComponentRef, type Ref, useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { Txt } from "../../components/Txt";
import { fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

export type TextFieldHandle = ComponentRef<typeof TextInput>;

interface TextFieldProps extends Omit<TextInputProps, "style" | "ref"> {
  ref?: Ref<TextFieldHandle>;
  label: string;
  error?: string | null;
  hint?: string;
  /** Champ mot de passe avec bouton « afficher ». */
  secure?: boolean;
}

/** Champ de formulaire de l'app : libellé, bordure 2 pt, message d'erreur annoncé par VoiceOver. */
export function TextField({ ref, label, error, hint, secure = false, onFocus, onBlur, ...rest }: TextFieldProps) {
  const c = useColors();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  // Erreur annoncée par VoiceOver dès qu'elle apparaît (iOS ignore accessibilityLiveRegion).
  useEffect(() => {
    if (error) AccessibilityInfo.announceForAccessibility(`${label} : ${error}`);
  }, [error, label]);
  const borderColor = error ? c.error : focused ? c.primary : c.line;

  return (
    <View style={styles.root}>
      <Txt variant="label" muted nativeID={`${label}-label`}>
        {label}
      </Txt>
      <View style={[styles.box, { borderColor, backgroundColor: focused ? c.bg : c.surface }]}>
        <TextInput
          ref={ref}
          placeholderTextColor={c.muted}
          selectionColor={c.accent}
          secureTextEntry={secure && !visible}
          autoCorrect={false}
          maxFontSizeMultiplier={1.6}
          accessibilityLabel={label}
          accessibilityHint={error ?? hint}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          {...rest}
          style={[styles.input, { color: c.ink }]}
        />
        {secure && (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={visible ? "Masquer le mot de passe" : "Afficher le mot de passe"}
            hitSlop={8}
            style={styles.eye}
          >
            <SymbolView name={visible ? "eye.slash.fill" : "eye.fill"} tintColor={c.muted} size={20} type="monochrome" />
          </Pressable>
        )}
      </View>
      {error ? (
        <Animated.View entering={FadeIn.duration(150)}>
          <Txt variant="caption" color={c.errorDark}>
            {error}
          </Txt>
        </Animated.View>
      ) : hint ? (
        <Txt variant="caption" muted>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6, alignSelf: "stretch" },
  box: { flexDirection: "row", alignItems: "center", borderWidth: 2, borderRadius: radius.md, minHeight: HIT + 8 },
  input: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.md, fontFamily: fonts.semibold, fontSize: 17 },
  eye: { width: HIT, height: HIT, alignItems: "center", justifyContent: "center" },
});
