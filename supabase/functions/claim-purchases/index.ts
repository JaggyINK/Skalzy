// Edge Function : livre au compte les achats faits en invité (migration 0005).
//
// Appel depuis l'app, juste après Purchases.logIn(uuid) (JWT Supabase envoyé par supabase-js) :
//   await supabase.functions.invoke("claim-purchases");
// RevenueCat relie l'id anonyme au compte sans webhook : on lui demande donc les achats de CE compte
// (API REST v1, clé secrète), puis on livre une seule fois ceux qui sont encore en attente au registre.
//
// Sécurité : l'UUID vient du JWT vérifié (jamais du corps de la requête) ; seules les transactions
// que RevenueCat rattache à ce compte sont livrables ; la RPC revérifie tout (service_role uniquement).
//
// Réponses : 200 {"delivered": n} · 401 sans JWT valide · 429 trop d'appels · 503 clé RevenueCat absente ·
//            502 RevenueCat injoignable · 500 erreur base.
// Déploiement : supabase functions deploy claim-purchases (JWT vérifié par Supabase, par défaut).
// Secrets : REVENUECAT_SECRET_API_KEY (+ SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY fournis).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { bearerToken, extractPurchases, ledgerKeysOf, type LedgerRow, selectClaimable, subscriberUrl } from "./logic.ts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const REVENUECAT_TIMEOUT_MS = 10_000;

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "POST uniquement" });

  const authorization = req.headers.get("Authorization");
  if (!bearerToken(authorization)) return json(401, { error: "connexion requise" });

  const url = Deno.env.get("SUPABASE_URL")!;
  const userClient = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: authorization! } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await userClient.auth.getUser();
  const userId = userData?.user?.id;
  if (userError || !userId) return json(401, { error: "connexion requise" });

  const secretKey = Deno.env.get("REVENUECAT_SECRET_API_KEY");
  if (!secretKey) return json(503, { error: "REVENUECAT_SECRET_API_KEY manquant" });

  const admin = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 0. Limite d'appels (migration 0008) : chaque appel interroge RevenueCat avec la clé secrète ;
  //    un compte qui boucle ne doit pas épuiser le quota du projet.
  const { data: allowed, error: limitError } = await admin.rpc("claim_purchases_allowed", { p_user: userId });
  if (limitError) console.error("claim_purchases_allowed", limitError.message);
  else if (allowed === false) return json(429, { error: "trop d'appels, réessaie plus tard" });

  // 1. Achats que RevenueCat rattache à ce compte (id anonyme relié par logIn compris).
  let body: unknown;
  try {
    const res = await fetch(subscriberUrl(userId), {
      headers: { Authorization: `Bearer ${secretKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(REVENUECAT_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error("revenuecat", res.status); // statut seulement : jamais la clé ni la réponse
      return json(502, { error: "RevenueCat indisponible" });
    }
    body = await res.json();
  } catch (e) {
    console.error("revenuecat", (e as Error).name);
    return json(502, { error: "RevenueCat indisponible" });
  }

  const { rcIds, transactions } = extractPurchases(body);
  if (transactions.length === 0) return json(200, { delivered: 0 });

  // 2. Croisement avec les achats en attente du registre.
  const { data: rows, error: readError } = await admin
    .from("purchases_ledger")
    .select("transaction_id, user_id, applied_at, rc_ids")
    .in("transaction_id", ledgerKeysOf(transactions))
    .is("user_id", null)
    .is("applied_at", null);
  if (readError) {
    console.error("purchases_ledger", readError.message);
    return json(500, { error: "lecture impossible" });
  }
  const claimable = selectClaimable(userId, transactions, (rows ?? []) as LedgerRow[]);
  if (claimable.length === 0) return json(200, { delivered: 0 });

  // 3. Livraison unique (RPC SECURITY DEFINER, revérifie tout dans la transaction SQL).
  const { data, error } = await admin.rpc("claim_revenuecat_purchases", {
    p_uid: userId,
    p_transaction_ids: claimable,
    p_rc_ids: rcIds,
  });
  if (error) {
    console.error("claim_revenuecat_purchases", error.message);
    return json(500, { error: "écriture impossible" });
  }
  return json(200, { delivered: Number((data as { delivered?: number } | null)?.delivered ?? 0) });
});
