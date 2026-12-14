import type { CreditPack, CreditTopUp, PaidPlan } from "@/lib/paddle-config";

/**
 * Default display prices in USD, all one-time. The upgrade page asks Paddle
 * for the live price of each configured price ID (`usePaddlePrices`) and
 * falls back to these when the ID is empty or Paddle returns nothing.
 * Checkout always charges the Paddle price.
 *
 * Plan prices: docs/Rankoya_Subscription_Tiers_5934.pdf.
 */
export const PLAN_PRICES: Record<PaidPlan, number> = {
  professional: 39,
  agency: 139,
  reseller: 239,
};

export type WhiteLabelTier = "whitelabel_starter" | "whitelabel_pro" | "whitelabel_unlimited";

/** One-time White Label licences. Seat counts match the `reseller_seats` add-on. Prices not set yet. */
export const WHITE_LABEL_TIERS: Record<WhiteLabelTier, { price: number | null; seats: number | null }> = {
  whitelabel_starter: { price: null, seats: 100 },
  whitelabel_pro: { price: null, seats: 300 },
  whitelabel_unlimited: { price: null, seats: null },
};

/**
 * Credit packs (docs/Rankoya_Funnel_Credit_Specification.pdf). Shown on the
 * upgrade page but not on sale yet: the backend has no Paddle webhook that
 * grants the credits. Flip `CREDIT_PACKS_ON_SALE` once it does.
 */
export const CREDIT_PACKS_ON_SALE = false;

export const CREDIT_PACKS: Record<CreditPack, { price: number | null; credits: number }> = {
  credit_pack_s: { price: 27, credits: 500 },
  credit_pack_m: { price: 67, credits: 1500 },
  credit_pack_l: { price: 127, credits: 3000 },
  credit_pack_xl: { price: 197, credits: 5000 },
  // Spec: 1,000 credits at $20–30, no affiliate commission. Price not fixed yet.
  credit_pack_in_app: { price: null, credits: 1000 },
};

/** Default USD price of each credit top-up, shown only when Paddle has no live price. */
export const CREDIT_TOPUP_PRICES: Record<CreditTopUp, number> = {
  credits_20: 20,
  credits_30: 30,
  credits_40: 40,
  credits_50: 50,
};
