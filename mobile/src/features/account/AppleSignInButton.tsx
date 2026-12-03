import * as AppleAuthentication from "expo-apple-authentication";
import { useEffect, useState } from "react";
import { StyleSheet } from "react-native";

import { isAppleSignInAvailable } from "../../services/auth/authService";
import { radius } from "../../theme/tokens";

/** Disponibilité de Sign in with Apple (false dans Expo Go sans capacité, sur simulateur non connecté...). */
export function useAppleSignInAvailable(): boolean {
  const [available, setAvailable] = useState(false);
  useEffect(() => {
    let alive = true;
    void isAppleSignInAvailable().then((ok) => alive && setAvailable(ok));
    return () => {
      alive = false;
    };
  }, []);
  return available;
}

interface AppleSignInButtonProps {
  onPress: () => void;
  disabled?: boolean;
}

/** Bouton officiel Apple (couleurs et forme imposées par les règles de l'App Store). */
export function AppleSignInButton({ onPress, disabled }: AppleSignInButtonProps) {
  return (
    <AppleAuthentication.AppleAuthenticationButton
      buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
      buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
      cornerRadius={radius.md}
      onPress={disabled ? () => undefined : onPress}
      style={[styles.button, disabled && styles.disabled]}
    />
  );
}

const styles = StyleSheet.create({
  button: { height: 54, alignSelf: "stretch" },
  disabled: { opacity: 0.5 },
});
