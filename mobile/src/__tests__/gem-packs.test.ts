// Packs de gemmes : crédit local unique par transaction (invité ou sans Supabase).
import { creditGemPackOnce, MAX_CREDITED_TRANSACTIONS } from "../lib/motivation/gemPacks";
import { useProgress } from "../store/progressStore";

jest.mock("@react-native-async-storage/async-storage", () => jest.requireActual("@react-native-async-storage/async-storage/jest/async-storage-mock"));

describe("creditGemPackOnce (règle pure)", () => {
  it("crédite une fois, refuse la même transaction ensuite", () => {
    const first = creditGemPackOnce({ gems: 120, creditedTransactions: [] }, "tx-1", 1500);
    expect(first).toEqual({ gems: 1620, creditedTransactions: ["tx-1"] });
    expect(creditGemPackOnce(first!, "tx-1", 1500)).toBeNull();
    expect(creditGemPackOnce(first!, " tx-1 ", 1500)).toBeNull();
    expect(creditGemPackOnce(first!, "tx-2", 500)).toEqual({ gems: 2120, creditedTransactions: ["tx-1", "tx-2"] });
  });

  it("refuse une transaction vide ou un montant invalide", () => {
    expect(creditGemPackOnce({ gems: 0, creditedTransactions: [] }, "", 500)).toBeNull();
    expect(creditGemPackOnce({ gems: 0, creditedTransactions: [] }, "tx", 0)).toBeNull();
    expect(creditGemPackOnce({ gems: 0, creditedTransactions: [] }, "tx", Number.NaN)).toBeNull();
  });

  it("garde un historique borné", () => {
    const many = Array.from({ length: MAX_CREDITED_TRANSACTIONS }, (_, i) => `old-${i}`);
    const next = creditGemPackOnce({ gems: 0, creditedTransactions: many }, "new", 500)!;
    expect(next.creditedTransactions).toHaveLength(MAX_CREDITED_TRANSACTIONS);
    expect(next.creditedTransactions.at(-1)).toBe("new");
  });
});

describe("progressStore.creditGemPack", () => {
  beforeEach(() => {
    useProgress.getState().reset();
    useProgress.setState({ gemsMode: "local", gems: 30, creditedGemTransactions: [] });
  });

  it("invité : +500 une seule fois, même si l'achat est notifié deux fois", () => {
    expect(useProgress.getState().creditGemPack("apple-tx-42", 500)).toBe(true);
    expect(useProgress.getState().creditGemPack("apple-tx-42", 500)).toBe(false);
    expect(useProgress.getState().gems).toBe(530);
  });

  it("la réinitialisation garde les transactions créditées (pas de nouveau crédit possible)", () => {
    useProgress.getState().creditGemPack("apple-tx-7", 4000);
    useProgress.getState().reset();
    expect(useProgress.getState().creditGemPack("apple-tx-7", 4000)).toBe(false);
  });
});
