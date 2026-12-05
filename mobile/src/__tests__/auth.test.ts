import { parseAuthRedirect, REFUSED_LINK_CODE } from "../services/auth/redirect";
import { validateEmail, validatePassword, validatePasswordConfirmation, validatePseudo } from "../services/auth/validation";
import { authErrorMessage, isNetworkError, OFFLINE_MESSAGE } from "../services/supabase/errors";
import { base64ToUtf8, utf8ToBase64 } from "../services/supabase/base64";

describe("comptes : validation des champs", () => {
  it("email", () => {
    expect(validateEmail("")).toMatch(/email/i);
    expect(validateEmail("lea@")).not.toBeNull();
    expect(validateEmail("  Lea@Skalzy.app ")).toBeNull();
  });

  it("mot de passe : règles à l'inscription seulement", () => {
    expect(validatePassword("abc", "signup")).toMatch(/8 caractères/);
    expect(validatePassword("abcdefgh", "signup")).toMatch(/chiffre/);
    expect(validatePassword("abcdefg1", "signup")).toBeNull();
    expect(validatePassword("abc", "signin")).toBeNull();
    expect(validatePassword("", "signin")).not.toBeNull();
    expect(validatePasswordConfirmation("a", "b")).not.toBeNull();
  });

  it("pseudo : facultatif à l'inscription, de 3 à 20 caractères", () => {
    expect(validatePseudo("")).toBeNull();
    expect(validatePseudo("", true)).not.toBeNull();
    expect(validatePseudo("Léa la boss")).toBeNull();
    expect(validatePseudo("Lé")).toMatch(/3/);
    expect(validatePseudo("x".repeat(21))).toMatch(/20/);
    expect(validatePseudo("<script>")).not.toBeNull();
  });
});

describe("comptes : liens de retour skalzy://auth/callback", () => {
  it("flux PKCE : le code est lu, l'appareil qui a fait la demande l'échange", () => {
    expect(parseAuthRedirect("skalzy://auth/callback?code=abc")).toEqual({ kind: "code", code: "abc", type: null });
    expect(parseAuthRedirect("exp://192.168.1.2:8081/--/auth/callback?code=abc")).toEqual({ kind: "code", code: "abc", type: null });
    expect(parseAuthRedirect("skalzy://auth/callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid")).toEqual({
      kind: "error",
      code: "otp_expired",
      description: "Email link is invalid",
    });
  });

  it("liens fabriqués refusés : jetons dans l'adresse, token_hash (connexion forcée au compte d'un tiers)", () => {
    const refused = { kind: "error", code: REFUSED_LINK_CODE, description: null };
    expect(parseAuthRedirect("skalzy://auth/callback#access_token=AT&refresh_token=RT&type=magiclink")).toEqual(refused);
    expect(parseAuthRedirect("skalzy://auth/callback?token_hash=h&type=magiclink")).toEqual(refused);
    expect(authErrorMessage({ code: REFUSED_LINK_CODE })).toMatch(/pas valable/);
    expect(authErrorMessage({ name: "AuthPKCECodeVerifierMissingError", code: "pkce_code_verifier_not_found" })).toMatch(/iPhone/);
  });

  it("seul le chemin auth/callback est un retour d'authentification", () => {
    expect(parseAuthRedirect("skalzy://r/K7PQ2M")).toBeNull();
    expect(parseAuthRedirect("skalzy://r/K7PQ2M?code=abc")).toBeNull();
    expect(parseAuthRedirect("skalzy://lesson/x#access_token=AT&refresh_token=RT")).toBeNull();
  });
});

describe("comptes : messages d'erreur", () => {
  it("hors ligne détecté et traduit", () => {
    expect(isNetworkError({ message: "TypeError: Network request failed" })).toBe(true);
    expect(isNetworkError({ name: "AuthRetryableFetchError", message: "" })).toBe(true);
    expect(authErrorMessage({ message: "Network request failed" })).toBe(OFFLINE_MESSAGE);
  });

  it("codes Supabase -> français", () => {
    expect(authErrorMessage({ code: "invalid_credentials" })).toMatch(/incorrect/);
    expect(authErrorMessage({ code: "email_not_confirmed" })).toMatch(/Confirme/);
    expect(authErrorMessage({ message: "User already registered" })).toMatch(/existe déjà/);
  });
});

describe("session chiffrée : encodage UTF-8 <-> base64", () => {
  it("aller-retour avec accents et emoji", () => {
    const text = JSON.stringify({ pseudo: "Léa 🐡", token: "abc" });
    expect(base64ToUtf8(utf8ToBase64(text))).toBe(text);
  });
});
