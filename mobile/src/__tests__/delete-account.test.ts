// Suppression du compte avec révocation Sign in with Apple : Edge Function delete-account simulée
// (contrat de supabase/functions/delete-account/index.ts : 200, 428 code_apple_requis, force, 500), repli RPC.
import { type AppleCodeResult, type DeletionDeps, runAccountDeletion, toInvokeResult } from "../services/auth/deletion";
import { isNetworkError } from "../services/supabase/errors";
import { createFakeSupabase, type FakeSupabase } from "../test-utils/fakeSupabase";

const USER = "33333333-3333-3333-3333-333333333333";

/** Fonction serveur simulée : même décision que decideDeletion (compte Apple sans code ni force -> 428). */
function deleteFunction(fake: FakeSupabase, opts: { appleAccount: boolean; status?: number }) {
  fake.functionHandlers["delete-account"] = (body) => {
    if (opts.status) return { status: opts.status, body: { error: "suppression impossible" } };
    if (opts.appleAccount && !body.authorization_code && !body.force) return { status: 428, body: { status: "code_apple_requis" } };
    if (opts.appleAccount && body.authorization_code) return { status: 200, body: { status: "ok", apple: { revoked: true } } };
    return { status: 200, body: { status: "ok", apple: opts.appleAccount ? { revoked: false, reason: "force" } : null } };
  };
}

function deps(fake: FakeSupabase, provider: string | null, sheets: AppleCodeResult[], confirm = true) {
  const calls = { sheets: 0, confirms: [] as string[] };
  const d: DeletionDeps = {
    provider,
    requestAppleCode: async () => {
      calls.sheets += 1;
      return sheets.shift() ?? { kind: "cancelled" };
    },
    invokeFunction: async (body) => toInvokeResult(await fake.client.functions.invoke("delete-account", { body })),
    rpcDelete: async () => {
      const { error } = await fake.client.rpc("delete_my_account");
      return error ? { ok: false, network: isNetworkError(error) } : { ok: true };
    },
    confirmWithoutRevoke: async (reason) => {
      calls.confirms.push(reason);
      return confirm;
    },
  };
  return { d, calls };
}

describe("suppression du compte : Sign in with Apple", () => {
  it("compte Apple : nouvelle feuille Apple, code envoyé, lien révoqué", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: true });
    const { d, calls } = deps(fake, "apple", [{ kind: "code", code: "c-frais" }]);
    expect(await runAccountDeletion(d)).toEqual({ ok: true, via: "function", appleRevoked: true });
    expect(calls.sheets).toBe(1);
    expect(fake.functionCalls).toEqual([{ name: "delete-account", body: { authorization_code: "c-frais" } }]);
    expect(fake.rpcCalls).toEqual([]);
  });

  it("428 (pas de code) -> la feuille Apple est rouverte, puis suppression avec révocation", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: true });
    // Fournisseur inconnu de l'app (compte lié à Apple après coup) : 1er appel sans code.
    const { d, calls } = deps(fake, "email", [{ kind: "code", code: "c-2" }]);
    expect(await runAccountDeletion(d)).toEqual({ ok: true, via: "function", appleRevoked: null });
    expect(fake.functionCalls.map((c) => c.body)).toEqual([{}, { authorization_code: "c-2" }]);
    expect(calls.sheets).toBe(1);
  });

  it("feuille Apple annulée -> proposer de supprimer sans révocation (force: true)", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: true });
    const { d, calls } = deps(fake, "apple", [{ kind: "cancelled" }], true);
    expect(await runAccountDeletion(d)).toEqual({ ok: true, via: "function", appleRevoked: false });
    expect(calls.confirms).toEqual(["cancelled"]);
    expect(fake.functionCalls.map((c) => c.body)).toEqual([{ force: true }]);
  });

  it("feuille annulée et suppression refusée par l'utilisateur : rien n'est supprimé", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: true });
    const { d } = deps(fake, "apple", [{ kind: "cancelled" }], false);
    expect(await runAccountDeletion(d)).toEqual({ ok: false, reason: "cancelled" });
    expect(fake.functionCalls).toEqual([]);
    expect(fake.rpcCalls).toEqual([]);
  });

  it("428 puis feuille annulée -> force", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: true });
    const { d, calls } = deps(fake, null, [{ kind: "cancelled" }]);
    expect(await runAccountDeletion(d)).toMatchObject({ ok: true, via: "function" });
    expect(fake.functionCalls.map((c) => c.body)).toEqual([{}, { force: true }]);
    expect(calls.confirms).toEqual(["cancelled"]);
  });

  it("fonction injoignable (réseau, pas déployée) -> repli sur la RPC delete_my_account", async () => {
    const fake = createFakeSupabase(USER);
    fake.rpcResponses.delete_my_account = { data: null, error: null };
    const { d } = deps(fake, "apple", [{ kind: "code", code: "c-3" }]);
    expect(await runAccountDeletion(d)).toEqual({ ok: true, via: "rpc", appleRevoked: false });
    expect(fake.rpcCalls.map((c) => c.fn)).toEqual(["delete_my_account"]);
  });

  it("erreur 500 de la fonction -> repli RPC ; tout hors ligne -> message hors ligne", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: false, status: 500 });
    fake.rpcResponses.delete_my_account = { data: null, error: null };
    expect(await runAccountDeletion(deps(fake, "email", []).d)).toEqual({ ok: true, via: "rpc", appleRevoked: null });

    const offline = createFakeSupabase(USER);
    deleteFunction(offline, { appleAccount: false });
    offline.setOffline(true);
    expect(await runAccountDeletion(deps(offline, "email", []).d)).toEqual({ ok: false, reason: "offline" });
  });

  it("compte email : appel direct, sans feuille Apple ; 401 -> session expirée", async () => {
    const fake = createFakeSupabase(USER);
    deleteFunction(fake, { appleAccount: false });
    const { d, calls } = deps(fake, "email", []);
    expect(await runAccountDeletion(d)).toEqual({ ok: true, via: "function", appleRevoked: null });
    expect(calls.sheets).toBe(0);
    expect(fake.functionCalls).toEqual([{ name: "delete-account", body: {} }]);

    const expired = createFakeSupabase(USER);
    deleteFunction(expired, { appleAccount: false, status: 401 });
    expect(await runAccountDeletion(deps(expired, "email", []).d)).toEqual({ ok: false, reason: "session" });
    expect(expired.rpcCalls).toEqual([]);
  });
});
