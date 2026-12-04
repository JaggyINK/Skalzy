import { useCallback, useMemo, useState } from "react";

import type { Consumable } from "../../services/purchases";
import { useConsumables } from "../purchases/useCatalog";
import { useBuyConsumable } from "./useLives";

/**
 * Packs de vies et d'énergie (prix du store, repli sur le catalogue) et pack en cours de confirmation.
 * À combiner avec <PackCheckoutSheet> : la renonciation au droit de rétractation y est obligatoire.
 */
export function usePackCheckout(initialId?: string) {
  const consumables = useConsumables();
  const { buy, pending } = useBuyConsumable();
  const energyPacks = useMemo(() => consumables.filter((p) => p.grant.kind === "energy"), [consumables]);
  const heartPacks = useMemo(() => consumables.filter((p) => p.grant.kind === "hearts"), [consumables]);
  const [checkout, setCheckout] = useState<Consumable | null>(() => consumables.find((p) => p.id === initialId) ?? null);
  const openCheckout = useCallback((product: Consumable) => setCheckout(product), []);
  const closeCheckout = useCallback(() => setCheckout(null), []);
  const buyProduct = useCallback((product: Consumable) => buy(product.id), [buy]);
  return { energyPacks, heartPacks, checkout, openCheckout, closeCheckout, buyProduct, pending };
}
