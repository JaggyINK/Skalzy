import { useCallback, useMemo, useState } from "react";

import { type Consumable, isGemsPack } from "../../services/purchases";
import { useConsumables } from "../purchases/useCatalog";
import { useBuyConsumable } from "./useLives";

/**
 * Packs (prix du store, repli sur le catalogue) et pack en cours de confirmation :
 * `livesPacks` (5 vies, vies illimitées 24 h / 7 jours) et `gemPacks` (500, 1 500, 4 000 gemmes).
 * À combiner avec <PackCheckoutSheet> : la renonciation au droit de rétractation y est obligatoire.
 */
export function usePackCheckout(initialId?: string) {
  const consumables = useConsumables();
  const { buy, pending } = useBuyConsumable();
  const livesPacks = useMemo(() => consumables.filter((p) => !isGemsPack(p)), [consumables]);
  const gemPacks = useMemo(() => consumables.filter(isGemsPack), [consumables]);
  const [checkout, setCheckout] = useState<Consumable | null>(() => consumables.find((p) => p.id === initialId) ?? null);
  const openCheckout = useCallback((product: Consumable) => setCheckout(product), []);
  const closeCheckout = useCallback(() => setCheckout(null), []);
  const buyProduct = useCallback((product: Consumable) => buy(product.id), [buy]);
  return { livesPacks, gemPacks, checkout, openCheckout, closeCheckout, buyProduct, pending };
}
