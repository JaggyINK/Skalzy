// Edge Function : webhook RevenueCat -> purchases_ledger + vies, vies illimitées et gemmes.
// Déploiement : supabase functions deploy revenuecat-webhook --no-verify-jwt
// (RevenueCat n'envoie pas de jeton Supabase : on vérifie notre propre secret.)
// Secrets : REVENUECAT_WEBHOOK_SECRET (+ SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY, fournis par Supabase).
import { createClient } from "jsr:@supabase/supabase-js@2";
import { isAuthorized, planEvent, type RevenueCatEvent } from "./logic.ts";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "POST uniquement" });

  const secret = Deno.env.get("REVENUECAT_WEBHOOK_SECRET");
  if (!secret) return json(500, { error: "REVENUECAT_WEBHOOK_SECRET manquant" });
  if (!isAuthorized(req.headers.get("Authorization"), secret)) return json(401, { error: "non autorisé" });

  let body: { event?: RevenueCatEvent } | null = null;
  try {
    body = await req.json();
  } catch {
    return json(400, { error: "JSON invalide" });
  }

  const plan = planEvent(body?.event);
  // Événement ignoré (TEST, TRANSFER, BILLING_ISSUE…) : 200 pour que RevenueCat ne réessaie pas.
  if (plan.action === "ignore") return json(200, { status: "ignore", reason: plan.reason });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Une seule transaction SQL : insertion idempotente au registre puis effet (migrations 0002 et 0003).
  const { data, error } = await supabase.rpc("apply_revenuecat_event", {
    ...plan.write,
    p_raw: body?.event ?? null,
  });
  if (error) {
    console.error("apply_revenuecat_event", error.message);
    // 500 : RevenueCat réessaiera plus tard ; la clé unique empêche tout double crédit.
    return json(500, { error: "écriture impossible" });
  }
  return json(200, data);
});
