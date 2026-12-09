"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";

import { PaddleContext } from "@/providers/paddle-provider";
import { accountKeys } from "@/features/account/query-keys";

/**
 * Live prices from Paddle for the given price IDs, keyed by price ID, as
 * Paddle formats them for the buyer's location (currency and tax included).
 *
 * Empty IDs are skipped. When Paddle isn't configured, isn't ready, or the
 * preview fails, the map is empty and callers show their hardcoded default.
 */
export function usePaddlePrices(priceIds: readonly string[]): Record<string, string> {
  const { paddle, paddleReady } = React.useContext(PaddleContext);
  const ids = React.useMemo(() => [...new Set(priceIds.filter(Boolean))].sort(), [priceIds]);

  const { data } = useQuery({
    queryKey: accountKeys.paddlePrices(ids),
    enabled: Boolean(paddle && paddleReady && ids.length > 0),
    staleTime: 10 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const preview = await paddle!.PricePreview({ items: ids.map((priceId) => ({ priceId, quantity: 1 })) });
      const prices: Record<string, string> = {};
      for (const item of preview?.data?.details?.lineItems ?? []) {
        const id = item.price?.id;
        const formatted = item.formattedTotals?.total;
        if (id && formatted) prices[id] = formatted;
      }
      return prices;
    },
  });

  return data ?? {};
}
