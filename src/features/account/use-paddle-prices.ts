"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter } from "next-intl";

import { PaddleContext } from "@/providers/paddle-provider";
import { accountKeys } from "@/features/account/query-keys";

/** A Paddle price as a number in major units (e.g. 39 for $39.00) with its currency. */
type LivePrice = { amount: number; currency: string };

/** Decimal places a currency is written with (2 for USD, 0 for JPY). */
function currencyDigits(currency: string): number {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions().maximumFractionDigits ?? 2;
  } catch {
    return 2;
  }
}

/**
 * Reads the amount back out of Paddle's formatted total ("$39.00", "39,00 €",
 * "¥3,900"): its digits, shifted by the currency's decimal places. This avoids
 * depending on whether `totals.total` is in major or minor units.
 */
function parseFormatted(formatted: string, currency: string): number | null {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return null;
  return Number(digits) / 10 ** currencyDigits(currency);
}

export type PaddlePrices = {
  /**
   * Live price for a price ID, rounded to a whole number and formatted in the
   * buyer's currency. `undefined` while it loads; `null` when Paddle has no
   * price for it (empty ID, Paddle off or failed), so callers show their
   * hardcoded default.
   */
  get: (priceId: string) => string | null | undefined;
};

/**
 * Live prices from Paddle for the given price IDs, for the buyer's location
 * (currency and tax included), rounded to whole numbers.
 */
export function usePaddlePrices(priceIds: readonly string[]): PaddlePrices {
  const { paddle, paddleReady, paddleConfigured, paddleFailed } = React.useContext(PaddleContext);
  const format = useFormatter();
  const ids = React.useMemo(() => [...new Set(priceIds.filter(Boolean))].sort(), [priceIds]);

  const query = useQuery({
    queryKey: accountKeys.paddlePrices(ids),
    enabled: Boolean(paddle && paddleReady && ids.length > 0),
    staleTime: 10 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const preview = await paddle!.PricePreview({ items: ids.map((priceId) => ({ priceId, quantity: 1 })) });
      const currency = preview?.data?.currencyCode ?? "USD";
      const prices: Record<string, LivePrice> = {};
      for (const item of preview?.data?.details?.lineItems ?? []) {
        const id = item.price?.id;
        const amount = item.formattedTotals?.total ? parseFormatted(item.formattedTotals.total, currency) : null;
        if (id && amount != null) prices[id] = { amount, currency };
      }
      return prices;
    },
  });

  // Paddle is still starting, or the preview is in flight.
  const waiting = paddleConfigured && !paddleFailed && (!paddleReady || query.isPending) && !query.isError;

  return React.useMemo<PaddlePrices>(
    () => ({
      get: (priceId) => {
        if (!priceId || !paddleConfigured) return null;
        const live = query.data?.[priceId];
        if (live) {
          return format.number(live.amount, {
            style: "currency",
            currency: live.currency,
            minimumFractionDigits: 0,
            maximumFractionDigits: 0,
          });
        }
        return waiting ? undefined : null;
      },
    }),
    [query.data, waiting, paddleConfigured, format],
  );
}

/** A hardcoded USD default as a whole-dollar price, for when Paddle has none. */
export function useWholeDollars() {
  const format = useFormatter();
  return React.useCallback(
    (amount: number) =>
      format.number(amount, { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 0 }),
    [format],
  );
}
