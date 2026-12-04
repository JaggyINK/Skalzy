// Edge Function : webhook RevenueCat -> purchases_ledger + vies, vies illimitées et gemmes
// (achats faits en invité livrés au compte relié ensuite : migration 0004).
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
  // Événement ignoré (TEST, BILLING_ISSUE, transfert sans compte…) : 200 pour que RevenueCat ne réessaie pas.
  if (plan.action === "ignore") return json(200, { status: "ignore", reason: plan.reason });

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Une seule transaction SQL, idempotente :
  // - achat / remboursement : registre puis effet ; achat d'un invité gardé en attente (migrations 0002 à 0004) ;
  // - TRANSFER : livraison unique des achats en attente de l'invité au compte (migration 0004).
  const rpc = plan.action === "transfer" ? "apply_revenuecat_transfer" : "apply_revenuecat_event";
  const { data, error } = await supabase.rpc(rpc, { ...plan.write, p_raw: body?.event ?? null });
  if (error) {
    console.error(rpc, error.message);
    // 500 : RevenueCat réessaiera plus tard ; la clé unique empêche tout double crédit.
    return json(500, { error: "écriture impossible" });
  }
  return json(200, data);
});
