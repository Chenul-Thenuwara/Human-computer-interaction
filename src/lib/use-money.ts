import { useMemo } from "react";
import { moneyOf } from "./estimate";
import { useSiteContent } from "./site-content-context";

/** The currency and rates that estimates are shown in. */
export function useMoney() {
  const { currency, estimates } = useSiteContent().content;
  return useMemo(() => moneyOf({ currency, estimates }), [currency, estimates]);
}
