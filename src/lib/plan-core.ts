import type { AllUserSubscriptionsNew } from "@/types/types";
import { PLAN_ENTITLEMENTS, type BooleanFeature, type CountedResource, type Entitlements } from "@/config/entitlements";

/**
 * Plan derivation with no UI imports, so proxy.ts can use it without pulling
 * icons and components into its bundle. `lib/plan.ts` re-exports these for
 * app code alongside the presentational metadata.
 */
export type PlanName = "free" | "professional" | "agency" | "reseller";

export const PLAN_NAMES: readonly PlanName[] = ["free", "professional", "agency", "reseller"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizePlan(value: unknown): PlanName {
  return value === "professional" || value === "agency" || value === "reseller" ? value : "free";
}

/**
 * Derives the user's current plan from the subscriptions shape:
 *   paid:  { subscription: { name, status, ... }, addons }
 *   free:  { plan: "free", addons: [] }
 * A subscription only counts when its `status` is truthy.
 */
export function getActivePlan(subscriptions: AllUserSubscriptionsNew | null | undefined): PlanName {
  if (!isRecord(subscriptions)) {
    return "free";
  }

  const subscription = isRecord(subscriptions.subscription) ? subscriptions.subscription : null;

  if (subscription && subscription.status) {
    return normalizePlan(subscription.name);
  }

  return normalizePlan(subscriptions.plan);
}

/** AppSumo License Tier 1/2/3 → plan. */
export function planForAppSumoTier(tier: number | null | undefined): PlanName {
  if (tier === 1) return "professional";
  if (tier === 2) return "agency";
  if (tier === 3) return "reseller";
  return "free";
}

/** The subset of the session cookie the gates need. */
export interface PlanAccessSession {
  role?: string;
  subscriptions?: AllUserSubscriptionsNew | null;
  /** Tier of an active AppSumo license; null or missing when there is none. */
  appsumo_tier?: number | null;
}

const isAdminRole = (role: string | undefined) => {
  const value = role?.toLowerCase() || "";
  return value === "admin" || value === "super_admin";
};

/** /admin is for the `admin` role only (exact match, like the proxy). */
export const isAdminSession = (session: PlanAccessSession | null | undefined) => session?.role === "admin";

/** Admins skip every plan gate. */
export const bypassesPlanGates = (session: PlanAccessSession | null | undefined) => isAdminRole(session?.role);

/**
 * The plan the gates use: the Paddle (or admin-set) plan, or the AppSumo
 * license tier when that is higher. Both are sold as the same tiers.
 */
export function getSessionPlan(session: PlanAccessSession | null | undefined): PlanName {
  if (!session) return "free";
  const subscribed = getActivePlan(session.subscriptions);
  const appSumo = planForAppSumoTier(session.appsumo_tier);
  return PLAN_NAMES.indexOf(appSumo) > PLAN_NAMES.indexOf(subscribed) ? appSumo : subscribed;
}

/** Entitlements for the session. Admins get the top tier's. */
export function getEntitlements(session: PlanAccessSession | null | undefined): Entitlements {
  return PLAN_ENTITLEMENTS[bypassesPlanGates(session) ? "reseller" : getSessionPlan(session)];
}

/** Whether the White Label add-on (`reseller_seats`) is active. Same check as lib/subscription.ts. */
function ownsWhiteLabelAddon(subscriptions: AllUserSubscriptionsNew | null | undefined): boolean {
  const addons = subscriptions?.addons;
  if (!addons || Array.isArray(addons)) return false;
  const seats = addons.reseller_seats;
  return Boolean(seats && typeof seats === "object" && seats.status);
}

/** A boolean feature. Custom domain / White Label also unlocks with the White Label add-on. */
export function can(session: PlanAccessSession | null | undefined, feature: BooleanFeature): boolean {
  if (!session) return false;
  if (getEntitlements(session)[feature]) return true;
  return feature === "customDomain" && ownsWhiteLabelAddon(session.subscriptions);
}

/** The cap on a counted resource; null is unlimited. */
export function limitFor(session: PlanAccessSession | null | undefined, resource: CountedResource): number | null {
  return getEntitlements(session)[resource];
}

/** Whether adding one more would go over the plan's cap. */
export function isAtLimit(session: PlanAccessSession | null | undefined, resource: CountedResource, used: number) {
  const limit = limitFor(session, resource);
  return limit !== null && used >= limit;
}

/** The cheapest plan that unlocks a feature, or that allows one more than `used`. */
export function cheapestPlanFor(
  target: { feature: BooleanFeature } | { resource: CountedResource; used: number },
): PlanName | null {
  const paid = PLAN_NAMES.filter((plan) => plan !== "free");
  return (
    paid.find((plan) => {
      const row = PLAN_ENTITLEMENTS[plan];
      if ("feature" in target) return row[target.feature];
      const limit = row[target.resource];
      return limit === null || target.used < limit;
    }) ?? null
  );
}

/** Custom domain and White Label setup: Enterprise, the White Label add-on, or admins. */
export const canUseWhiteLabel = (session: PlanAccessSession | null | undefined) => can(session, "customDomain");

/** Reseller console: admins, or the Enterprise (`reseller`) plan. */
export const canUseResellerConsole = (session: PlanAccessSession | null | undefined) => can(session, "reseller");

/** Agency resources: admins, or the Agency or Enterprise plan. */
export const canUseAgencyResources = (session: PlanAccessSession | null | undefined) => can(session, "agency");
