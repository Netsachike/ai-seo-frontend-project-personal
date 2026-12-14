import type { PlanName } from "./plan-core";

/**
 * Paddle price IDs, supplied via env vars from the Paddle dashboard. Every
 * product is a ONE-TIME (non-recurring) price: the plans, the White Label
 * licences, Remove Branding and the credit packs.
 *
 * Plans follow docs/Rankoya_Subscription_Tiers_5934.pdf and are the same tiers
 * AppSumo sells as License Tier 1/2/3. `reseller` is the internal key for the
 * plan users see as Enterprise.
 *
 * Env reads stay literal so Next inlines them.
 */
export type PaidPlan = Exclude<PlanName, "free">;

export const PLAN_PRICE_IDS: Record<PaidPlan, string> = {
  professional: process.env.NEXT_PUBLIC_PADDLE_PROFESSIONAL ?? "",
  agency: process.env.NEXT_PUBLIC_PADDLE_AGENCY ?? "",
  reseller: process.env.NEXT_PUBLIC_PADDLE_ENTERPRISE ?? "",
};

export const WHITE_LABEL_PRICE_IDS = {
  whitelabel_starter: process.env.NEXT_PUBLIC_PADDLE_WHITELABEL_STARTER ?? "",
  whitelabel_pro: process.env.NEXT_PUBLIC_PADDLE_WHITELABEL_PRO ?? "",
  whitelabel_unlimited: process.env.NEXT_PUBLIC_PADDLE_WHITELABEL_UNLIMITED ?? "",
} as const;

/** Credit packs: cards are shown, checkout waits until the backend grants credits on payment. */
export const CREDIT_PACK_PRICE_IDS = {
  credit_pack_s: process.env.NEXT_PUBLIC_PADDLE_CREDIT_PACK_S ?? "",
  credit_pack_m: process.env.NEXT_PUBLIC_PADDLE_CREDIT_PACK_M ?? "",
  credit_pack_l: process.env.NEXT_PUBLIC_PADDLE_CREDIT_PACK_L ?? "",
  credit_pack_xl: process.env.NEXT_PUBLIC_PADDLE_CREDIT_PACK_XL ?? "",
  credit_pack_in_app: process.env.NEXT_PUBLIC_PADDLE_CREDIT_PACK_IN_APP ?? "",
} as const;

export type CreditPack = keyof typeof CREDIT_PACK_PRICE_IDS;

/** One-time add-on that removes "Powered by Rankoya". */
export const REMOVE_BRANDING_PRICE_ID = process.env.NEXT_PUBLIC_PADDLE_REMOVE_BRANDING_LIFETIME ?? "";

/** Resolves the Paddle price ID for a paid plan (Free has no checkout). */
export function getPlanPriceId(plan: PlanName): string | undefined {
  if (plan === "free") return undefined;
  return PLAN_PRICE_IDS[plan] || undefined;
}

/**
 * Credit top-ups sold in Settings → Usage while billing is on Rankoya credits.
 * One-time prices; the backend grants the credits from the Paddle webhook.
 */
export const CREDIT_TOPUP_PRICE_IDS = {
  credits_20: process.env.NEXT_PUBLIC_PADDLE_CREDITS_20 ?? "",
  credits_30: process.env.NEXT_PUBLIC_PADDLE_CREDITS_30 ?? "",
  credits_40: process.env.NEXT_PUBLIC_PADDLE_CREDITS_40 ?? "",
  credits_50: process.env.NEXT_PUBLIC_PADDLE_CREDITS_50 ?? "",
} as const;

export type CreditTopUp = keyof typeof CREDIT_TOPUP_PRICE_IDS;
