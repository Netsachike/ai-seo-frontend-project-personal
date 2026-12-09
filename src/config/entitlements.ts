import type { PlanName } from "@/lib/plan-core";

/**
 * What each plan unlocks, from docs/Rankoya_Subscription_Tiers_5934.pdf.
 * The same tiers are sold through Paddle and AppSumo (License Tier 1/2/3 =
 * professional/agency/reseller). Free sits one level below Professional:
 * one website and nothing else; every other action prompts an upgrade.
 *
 * Counted limits use `null` for unlimited.
 * - websites: sites connected at the same time.
 * - publishingSites: sites the user can publish articles to.
 * - integrations: integrations connected at the same time.
 * - teamMembers: seats, the owner included.
 *
 * Credits are separate: they still pay for each AI / data action.
 */
export type BooleanFeature =
  | "aiVisibility"
  | "rankTracking"
  | "keywordResearch"
  | "competitorAnalysis"
  | "aiAssistant"
  | "contentGeneration"
  | "contentPlanning"
  | "customDomain"
  | "agency"
  | "reseller";

export type CountedResource = "websites" | "publishingSites" | "integrations" | "teamMembers";

export type Entitlements = Record<BooleanFeature, boolean> & Record<CountedResource, number | null>;

export const PLAN_ENTITLEMENTS: Record<PlanName, Entitlements> = {
  free: {
    aiVisibility: false,
    rankTracking: false,
    keywordResearch: false,
    competitorAnalysis: false,
    aiAssistant: false,
    contentGeneration: false,
    contentPlanning: false,
    customDomain: false,
    agency: false,
    reseller: false,
    websites: 1,
    publishingSites: 0,
    integrations: 0,
    teamMembers: 1,
  },
  professional: {
    aiVisibility: true,
    rankTracking: true,
    keywordResearch: true,
    competitorAnalysis: true,
    aiAssistant: false,
    contentGeneration: true,
    contentPlanning: false,
    customDomain: false,
    agency: false,
    reseller: false,
    websites: 1,
    publishingSites: 1,
    integrations: 1,
    teamMembers: 1,
  },
  agency: {
    aiVisibility: true,
    rankTracking: true,
    keywordResearch: true,
    competitorAnalysis: true,
    aiAssistant: true,
    contentGeneration: true,
    contentPlanning: false,
    customDomain: false,
    agency: true,
    reseller: false,
    websites: 2,
    publishingSites: 2,
    integrations: 2,
    teamMembers: 1,
  },
  reseller: {
    aiVisibility: true,
    rankTracking: true,
    keywordResearch: true,
    competitorAnalysis: true,
    aiAssistant: true,
    contentGeneration: true,
    contentPlanning: true,
    // Enterprise includes White Label; the White Label add-on also unlocks it on any plan.
    customDomain: true,
    agency: true,
    reseller: true,
    websites: null,
    publishingSites: null,
    integrations: null,
    teamMembers: null,
  },
};
