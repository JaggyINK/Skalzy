import type { SupabaseClient } from "@supabase/supabase-js";

import { checkPseudo, claimPseudo } from "../services/auth/pseudo";
import { pseudoToClaim } from "../services/auth/pseudoSession";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));
jest.mock("../services/supabase/client", () => ({ supabase: null }));

/** Faux client : la RPC renvoie la réponse donnée, ou lève une erreur réseau. */
const client = (reply: { data?: unknown; error?: unknown } | "network") =>
  ({
    rpc: jest.fn(async () => {
      if (reply === "network") throw new TypeError("Network request failed");
      return { data: reply.data ?? null, error: reply.error ?? null };
    }),
  }) as unknown as SupabaseClient & { rpc: jest.Mock };

describe("pseudo unique", () => {
  it("disponibilité : libre, pris, invalide (sans appel serveur), hors ligne", async () => {
    expect(await checkPseudo("lea.shop", client({ data: true }))).toBe("available");
    expect(await checkPseudo("lea.shop", client({ data: false }))).toBe("taken");
    const unused = client({ data: true });
    expect(await checkPseudo("ab", unused)).toBe("invalid");
    expect(unused.rpc).not.toHaveBeenCalled();
    expect(await checkPseudo("lea.shop", client("network"))).toBe("offline");
    expect(await checkPseudo("lea.shop", null)).toBe("offline");
  });

  it("changement : réponse du serveur, pseudo nettoyé avant l'envoi", async () => {
    const ok = client({ data: "ok" });
    expect(await claimPseudo("  Léa   la boss ", ok)).toBe("ok");
    expect(ok.rpc).toHaveBeenCalledWith("set_my_pseudo", { new_pseudo: "Léa la boss" });
    expect(await claimPseudo("lea.shop", client({ data: "taken" }))).toBe("taken");
    expect(await claimPseudo("lea.shop", client("network"))).toBe("offline");
    expect(await claimPseudo("lea.shop", client({ error: { message: "permission denied" } }))).toBe("error");
  });

  it("pseudo choisi à l'accueil : donné seulement à un compte lu, encore sans pseudo", () => {
    const profile = (pseudo: string | null) => ({ pseudo });
    expect(pseudoToClaim({ userId: "u1", profile: profile(null) }, "lea.shop")).toBe("lea.shop");
    expect(pseudoToClaim({ userId: "u1", profile: profile("Léa") }, "lea.shop")).toBeNull();
    expect(pseudoToClaim({ userId: "u1", profile: null }, "lea.shop")).toBeNull();
    expect(pseudoToClaim({ userId: null, profile: null }, "lea.shop")).toBeNull();
    expect(pseudoToClaim({ userId: "u1", profile: profile(null) }, null)).toBeNull();
  });
});
