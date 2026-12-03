// Edge Function : suppression du compte connecté, avec révocation Sign in with Apple.
//
// Appel depuis l'app (utilisateur connecté, JWT Supabase envoyé automatiquement par supabase-js) :
//   const { authorizationCode } = await AppleAuthentication.signInAsync({ requestedScopes: [] });
//   await supabase.functions.invoke("delete-account", { body: { authorization_code: authorizationCode } });
//
// Réponses :
//   200 {"status":"ok","apple":{"revoked":true|false,"reason"?}}  compte supprimé
//   428 {"status":"code_apple_requis"}  compte Apple sans code : relancer la feuille Apple,
//        ou renvoyer {"force": true} si l'utilisateur refuse (suppression sans révocation)
//   401 non connecté ; 500 erreur (l'app peut alors appeler la RPC delete_my_account en repli)
//
// Secrets : APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY (contenu du .p8), APPLE_CLIENT_ID=app.skalzy.ios
// (+ SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY fournis par Supabase).
import { createClient } from "jsr:@supabase/supabase-js@2";
import {
  APPLE_REVOKE_URL,
  APPLE_TOKEN_URL,
  createAppleClientSecret,
  decideDeletion,
  revokeRequestBody,
  tokenRequestBody,
  type DeletionRequest,
} from "./logic.ts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const FORM = { "Content-Type": "application/x-www-form-urlencoded" };

async function revokeAppleToken(code: string): Promise<void> {
  const clientId = Deno.env.get("APPLE_CLIENT_ID") ?? "app.skalzy.ios";
  const clientSecret = await createAppleClientSecret({
    teamId: Deno.env.get("APPLE_TEAM_ID") ?? "",
    keyId: Deno.env.get("APPLE_KEY_ID") ?? "",
    privateKey: Deno.env.get("APPLE_PRIVATE_KEY") ?? "",
    clientId,
  });

  // 1. L'authorization code (valable 5 min, usage unique) s'échange contre des jetons.
  const tokenRes = await fetch(APPLE_TOKEN_URL, {
    method: "POST",
    headers: FORM,
    body: tokenRequestBody(clientId, clientSecret, code),
  });
  const tokens = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok) throw new Error(`apple_token_${tokenRes.status}:${tokens.error ?? "?"}`);

  const token: string | undefined = tokens.refresh_token ?? tokens.access_token;
  if (!token) throw new Error("apple_token_absent");

  // 2. Révocation : coupe le lien entre l'Identifiant Apple et Skalzy.
  const revokeRes = await fetch(APPLE_REVOKE_URL, {
    method: "POST",
    headers: FORM,
    body: revokeRequestBody(clientId, clientSecret, token, tokens.refresh_token ? "refresh_token" : "access_token"),
  });
  if (!revokeRes.ok) throw new Error(`apple_revoke_${revokeRes.status}`);
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "POST uniquement" });

  const authorization = req.headers.get("Authorization");
  if (!authorization) return json(401, { error: "connexion requise" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const user = userData?.user;
  if (userError || !user) return json(401, { error: "connexion requise" });

  const body: DeletionRequest = await req.json().catch(() => ({}));
  const decision = decideDeletion(user, body);
  if (decision.step === "need_apple_code") return json(428, { status: "code_apple_requis" });

  let apple: { revoked: boolean; reason?: string } | null = null;
  if (decision.step === "revoke_then_delete") {
    try {
      await revokeAppleToken(decision.code);
      apple = { revoked: true };
    } catch (e) {
      // La suppression des données prime : on supprime quand même et on le signale.
      console.error("révocation Apple", (e as Error).message);
      apple = { revoked: false, reason: (e as Error).message };
    }
  } else if (decision.step === "delete_without_revoke") {
    apple = { revoked: false, reason: decision.reason };
  }

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    console.error("deleteUser", error.message);
    return json(500, { error: "suppression impossible", apple });
  }
  return json(200, { status: "ok", apple });
});
