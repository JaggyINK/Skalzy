import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, View } from "react-native";

import { Button } from "../../components/Button";
import { Txt } from "../../components/Txt";
import { LegalConsentNote } from "../../features/legal/LegalLinks";
import { AuthScaffold } from "../../features/account/AuthScaffold";
import { PseudoField, usePseudoCheck } from "../../features/account/PseudoField";
import { TextField, type TextFieldHandle } from "../../features/account/TextField";
import { useAuthAction } from "../../features/account/useAuthAction";
import { useCloseAccount } from "../../features/account/useCloseAccount";
import { signInWithEmail, signUpWithEmail } from "../../services/auth/authService";
import { PSEUDO_REFUSED_TEXT, PSEUDO_TAKEN_TEXT } from "../../services/auth/pseudo";
import { normalizeEmail, normalizePseudo, PASSWORD_MIN_LENGTH, validateEmail, validatePassword, validatePseudo } from "../../services/auth/validation";
import { useSettings } from "../../store/settingsStore";
import { fonts, HIT, radius, space } from "../../theme/tokens";
import { useColors } from "../../theme/useTheme";

type Mode = "signup" | "signin";

interface FieldErrors {
  pseudo?: string | null;
  email?: string | null;
  password?: string | null;
}

/** Email + mot de passe : inscription ou connexion (bascule en haut de l'écran). */
export default function EmailAuth() {
  const params = useLocalSearchParams<{ mode?: Mode }>();
  const close = useCloseAccount();
  const [mode, setMode] = useState<Mode>(params.mode === "signin" ? "signin" : "signup");
  // Pseudo choisi pendant l'accueil, repris ici (modifiable).
  const [pseudo, setPseudo] = useState(() => useSettings.getState().pseudo ?? "");
  const pseudoStatus = usePseudoCheck(pseudo);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [sentTo, setSentTo] = useState<string | null>(null);
  const { busy, error, setError, run } = useAuthAction();
  const emailRef = useRef<TextFieldHandle>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    void Haptics.selectionAsync();
    setMode(next);
    setErrors({});
    setError(null);
  };

  const submit = async () => {
    const nextErrors: FieldErrors = {
      pseudo: mode === "signup" ? (validatePseudo(pseudo, true) ??
            (pseudoStatus === "taken" ? PSEUDO_TAKEN_TEXT : pseudoStatus === "invalid" ? PSEUDO_REFUSED_TEXT : null)) : null,
      email: validateEmail(email),
      password: validatePassword(password, mode),
    };
    setErrors(nextErrors);
    if (nextErrors.pseudo || nextErrors.email || nextErrors.password) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      return;
    }
    // Gardé en local aussi : s'il est pris entre-temps, le compte est créé sans, et l'app le redemande.
    if (mode === "signup") useSettings.getState().setPseudo(normalizePseudo(pseudo));
    const outcome = await run(() =>
      mode === "signup" ? signUpWithEmail({ email, password, pseudo }) : signInWithEmail({ email, password }),
    );
    if (!outcome?.ok) return;
    if (outcome.needsConfirmation) setSentTo(normalizeEmail(email));
    else close();
  };

  if (sentTo) {
    return (
      <AuthScaffold
        title="Vérifie ta boîte mail"
        subtitle={`On t'a envoyé un lien de confirmation à ${sentTo}. Ouvre-le sur cet iPhone pour activer ton compte.`}
        pose="fete"
        puffySize={160}
        footer={<Button label="J'ai compris" variant="ghost" onPress={close} />}
      >
        <Button label="Ouvrir Mail" onPress={() => void Linking.openURL("message://")} />
        <Txt variant="caption" muted center>
          Rien reçu ? Regarde dans les spams, ou reviens en arrière pour corriger ton adresse.
        </Txt>
      </AuthScaffold>
    );
  }

  const signup = mode === "signup";

  return (
    <AuthScaffold
      title={signup ? "Crée ton compte" : "Content de te revoir !"}
      subtitle={signup ? "Gratuit, et ta progression est à l'abri." : "Connecte-toi pour retrouver ta progression."}
      pose={signup ? "base" : "bravo"}
      puffySize={96}
      banner={error}
    >
      <ModeSwitch mode={mode} onChange={switchMode} />
      {signup && (
        <PseudoField
          value={pseudo}
          onChangeText={(t) => {
            setPseudo(t);
            if (errors.pseudo) setErrors((e) => ({ ...e, pseudo: null }));
          }}
          status={pseudoStatus}
          error={errors.pseudo}
          onSubmitEditing={() => emailRef.current?.focus()}
        />
      )}
      <TextField
        ref={emailRef}
        label="Email"
        value={email}
        onChangeText={(t) => {
          setEmail(t);
          if (errors.email) setErrors((e) => ({ ...e, email: null }));
        }}
        error={errors.email}
        placeholder="toi@exemple.com"
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        textContentType={signup ? "username" : "emailAddress"}
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        submitBehavior="submit"
      />
      <TextField
        ref={passwordRef}
        label="Mot de passe"
        secure
        value={password}
        onChangeText={(t) => {
          setPassword(t);
          if (errors.password) setErrors((e) => ({ ...e, password: null }));
        }}
        error={errors.password}
        hint={signup ? `${PASSWORD_MIN_LENGTH} caractères minimum, avec une lettre et un chiffre.` : undefined}
        placeholder="••••••••"
        autoCapitalize="none"
        autoComplete={signup ? "new-password" : "current-password"}
        textContentType={signup ? "newPassword" : "password"}
        passwordRules={`minlength: ${PASSWORD_MIN_LENGTH}; required: lower; required: digit;`}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      <Button label={busy ? "Un instant…" : signup ? "Créer mon compte" : "Me connecter"} onPress={submit} disabled={busy} />
      {signup && <LegalConsentNote lead="En créant ton compte" />}
      {!signup && (
        <Button
          label="Mot de passe oublié ?"
          variant="ghost"
          onPress={() => router.push({ pathname: "/account/forgot-password", params: { email } })}
        />
      )}
      <Button label="Plutôt un lien magique" variant="ghost" onPress={() => router.replace("/account/magic-link")} />
    </AuthScaffold>
  );
}

function ModeSwitch({ mode, onChange }: { mode: Mode; onChange: (mode: Mode) => void }) {
  const c = useColors();
  const tabs: { id: Mode; label: string }[] = [
    { id: "signup", label: "Créer un compte" },
    { id: "signin", label: "Se connecter" },
  ];
  return (
    <View style={[styles.switch, { backgroundColor: c.surface, borderColor: c.line }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab.id === mode;
        return (
          <Pressable
            key={tab.id}
            onPress={() => onChange(tab.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, selected && { backgroundColor: c.bg, borderColor: c.primary }]}
          >
            <Txt style={styles.tabLabel} color={selected ? c.ink : c.muted} numberOfLines={1}>
              {tab.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: "row", borderWidth: 2, borderRadius: radius.pill, padding: 3 },
  tab: {
    flex: 1,
    minHeight: HIT,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  tabLabel: { fontFamily: fonts.extrabold, fontSize: 15 },
});
