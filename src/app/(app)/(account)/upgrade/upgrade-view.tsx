"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckIcon, FolderDownIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import { getActivePlan, type PlanName } from "@/lib/plan";
// Credit packs moved to Settings → Usage; the old pack cards below are commented out.
// import { CREDIT_PACK_PRICE_IDS, type CreditPack } from "@/lib/paddle-config";
import { PLAN_PRICE_IDS, WHITE_LABEL_PRICE_IDS, type PaidPlan } from "@/lib/paddle-config";
// import { CREDIT_PACKS, CREDIT_PACKS_ON_SALE } from "@/config/pricing";
import { PLAN_PRICES, WHITE_LABEL_TIERS, type WhiteLabelTier } from "@/config/pricing";
import { PLAN_ENTITLEMENTS, type BooleanFeature, type CountedResource } from "@/config/entitlements";
import SubscriptionService from "@/services/subscriptions";
import { PaddleContext } from "@/providers/paddle-provider";
import { accountHref } from "@/features/account/routes";
import { useSessionUser } from "@/features/account/use-session-user";
import { usePaddlePrices, useWholeDollars } from "@/features/account/use-paddle-prices";
import { usePaddleCheckout } from "@/features/account/use-paddle-checkout";
// White Label gate off for testing the custom domain flow; restore before launch.
// import { useWhiteLabelAccess } from "@/features/account/use-white-label-access";
import { ConfirmDialog } from "@/components/account/confirm-dialog";
// import { WhiteLabelUpgradeDialog } from "@/components/account/white-label-upgrade-dialog";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import type en from "@/messages/en.json";

type WhiteLabelFeatureKey = keyof (typeof en)["account"]["upgrade"]["features"];

/** One line on a card, already translated. */
type FeatureLine = { key: string; label: string; included: boolean };

type CardKey = PaidPlan | WhiteLabelTier;

type PlanCard = {
  key: CardKey;
  variant: "primary" | "secondary" | "agent";
  popular: boolean;
  /** White Label licences are standalone add-ons, not plans. */
  isAddon?: boolean;
  paddlePriceId: string;
  /** Hardcoded USD price shown when Paddle has no live price. */
  defaultPrice: number | null;
};

// Plan hierarchy: decides whether a card is an upgrade or already covered.
const PLAN_RANK: Record<PlanName, number> = { free: 0, professional: 1, agency: 2, reseller: 3 };

/** Plans are one-time: a lower plan is already included, never a downgrade. */
type PlanAction = "current" | "upgrade" | "included";

function getPlanAction(cardPlan: PlanName, activePlan: PlanName): PlanAction {
  if (cardPlan === activePlan) return "current";
  return PLAN_RANK[cardPlan] > PLAN_RANK[activePlan] ? "upgrade" : "included";
}

const PAID_PLANS: readonly PaidPlan[] = ["professional", "agency", "reseller"];

const PLANS: PlanCard[] = PAID_PLANS.map((plan) => ({
  key: plan,
  variant: plan === "professional" ? "primary" : plan === "agency" ? "secondary" : "agent",
  popular: plan === "agency",
  paddlePriceId: PLAN_PRICE_IDS[plan],
  defaultPrice: PLAN_PRICES[plan],
}));

const WHITELABEL_PLANS: PlanCard[] = (["whitelabel_starter", "whitelabel_pro", "whitelabel_unlimited"] as const).map(
  (tier) => ({
    key: tier,
    variant: tier === "whitelabel_pro" ? "agent" : "secondary",
    popular: tier === "whitelabel_pro",
    isAddon: true,
    paddlePriceId: WHITE_LABEL_PRICE_IDS[tier],
    defaultPrice: WHITE_LABEL_TIERS[tier].price,
  }),
);

const WHITELABEL_FEATURES: WhiteLabelFeatureKey[] = [
  "wlSeats",
  "wlPricing",
  "wlBrand",
  "wlDashboard",
  "wlKit",
  "wlSupport",
];

// const CREDIT_PACK_KEYS = Object.keys(CREDIT_PACK_PRICE_IDS) as CreditPack[];

/** Order the plan features are listed in on the cards. */
const BOOLEAN_FEATURES: BooleanFeature[] = [
  "aiVisibility",
  "rankTracking",
  "keywordResearch",
  "competitorAnalysis",
  "contentGeneration",
  "aiAssistant",
  "agency",
  "contentPlanning",
  "customDomain",
  "reseller",
];
const COUNTED_RESOURCES: CountedResource[] = ["websites", "publishingSites", "integrations", "teamMembers"];

const ALL_PRICE_IDS = [
  ...Object.values(PLAN_PRICE_IDS),
  ...Object.values(WHITE_LABEL_PRICE_IDS),
  // ...Object.values(CREDIT_PACK_PRICE_IDS),
];

// Credit packs moved to Settings → Usage: "credits" is no longer a tab here.
type UpgradeTab = "app" | "whitelabel";

/** Reads ?tab in a Suspense-isolated child, like the settings page. */
function UpgradeParamsReader({ onChange }: { onChange: (tab: UpgradeTab) => void }) {
  const searchParams = useSearchParams();
  const param = searchParams.get("tab");
  const tab: UpgradeTab = param === "whitelabel" ? param : "app";
  React.useEffect(() => {
    onChange(tab);
  }, [tab, onChange]);
  return null;
}

/**
 * Plans, White Label licences and credit packs, all one-time Paddle prices.
 * Plans follow docs/Rankoya_Subscription_Tiers_5934.pdf; prices come from
 * Paddle when the price ID is set, otherwise the defaults in config/pricing.
 */
export function UpgradeView() {
  const t = useTranslations("account.upgrade");
  const tPlan = useTranslations("account.plans");
  const wholeDollars = useWholeDollars();
  const router = useRouter();
  const [activeTab, setActiveTab] = React.useState<UpgradeTab>("app");
  const handleTabParam = React.useCallback((tab: UpgradeTab) => setActiveTab(tab), []);

  const { paddleReady, paddleConfigured } = React.useContext(PaddleContext);
  const livePrices = usePaddlePrices(ALL_PRICE_IDS);
  const sessionUser = useSessionUser();
  const activePlan = getActivePlan(sessionUser?.subscriptions);
  const activeSubscription = sessionUser?.subscriptions?.subscription;
  const activePlanLabel = tPlan(`${activePlan}.label`);

  // Accounts still on a legacy recurring Paddle plan must stop it before buying a one-time plan.
  const hasRecurringPlan =
    activePlan !== "free" &&
    !activeSubscription?.is_cancelled &&
    (activeSubscription?.type === "monthly" || activeSubscription?.type === "yearly");

  // The agency kit ships with the White Label add-on: cookie first, then the backend.
  // White Label gate off for testing the custom domain flow; restore before launch.
  // const { hasAccess: canAccessMarketingAssets } = useWhiteLabelAccess();
  // const [isWhiteLabelUpgradeOpen, setIsWhiteLabelUpgradeOpen] = React.useState(false);

  const openMarketingAssets = React.useCallback(() => {
    // if (!canAccessMarketingAssets) {
    //   setIsWhiteLabelUpgradeOpen(true);
    //   return;
    // }
    router.push(accountHref.agency());
  }, [router]);

  const [pendingPlan, setPendingPlan] = React.useState<PlanCard | null>(null);
  const [isProcessing, setIsProcessing] = React.useState(false);

  const cardName = React.useCallback(
    (plan: PlanCard) =>
      plan.isAddon ? t(`whiteLabelPlans.${plan.key as WhiteLabelTier}.name`) : tPlan(`${plan.key as PaidPlan}.label`),
    [t, tPlan],
  );

  /**
   * Paddle's price rounded to a whole number; `undefined` while it loads (the
   * card shows a skeleton); the hardcoded default only once Paddle has no
   * price; null when neither exists ("price coming soon").
   */
  const displayPrice = React.useCallback(
    (priceId: string, fallback: number | null): string | null | undefined => {
      const live = livePrices.get(priceId);
      if (live !== null) return live;
      return fallback != null ? wholeDollars(fallback) : null;
    },
    [livePrices, wholeDollars],
  );

  const openCheckout = usePaddleCheckout();

  const handleCardAction = React.useCallback(
    (plan: PlanCard) => {
      if (plan.isAddon) {
        if (!plan.paddlePriceId) {
          toast.error(t("errors.noPriceContact"));
          return;
        }
        openCheckout(plan.paddlePriceId);
        return;
      }
      if (hasRecurringPlan) {
        setPendingPlan(plan);
        return;
      }
      openCheckout(plan.paddlePriceId);
    },
    [hasRecurringPlan, openCheckout, t],
  );

  const confirmPlanChange = React.useCallback(async () => {
    if (!pendingPlan) return;
    setIsProcessing(true);
    try {
      if (activeSubscription?.id != null) {
        await SubscriptionService.cancelSubscription(activeSubscription.id);
      }
      openCheckout(pendingPlan.paddlePriceId);
      setPendingPlan(null);
    } catch (error) {
      toast.error(getErrorMessage(error, t("errors.update")));
    } finally {
      setIsProcessing(false);
    }
  }, [pendingPlan, activeSubscription, openCheckout, t]);

  /** Card lines from the entitlements table: limits first, then what's new or still missing at this tier. */
  const planFeatures = React.useCallback(
    (plan: PaidPlan): FeatureLine[] => {
      const rank = PLAN_RANK[plan];
      const current = PLAN_ENTITLEMENTS[plan];
      const previous = rank > 1 ? PLAN_ENTITLEMENTS[PAID_PLANS[rank - 2]] : null;
      const lines: FeatureLine[] = [];

      if (previous) {
        const previousPlan = PAID_PLANS[rank - 2];
        lines.push({
          key: "inherit",
          label: t("tierFeatures.everythingIn", { plan: tPlan(`${previousPlan}.label`) }),
          included: true,
        });
      }
      for (const resource of COUNTED_RESOURCES) {
        const limit = current[resource];
        lines.push({
          key: resource,
          label: limit == null ? t(`limits.${resource}Unlimited`) : t(`limits.${resource}`, { count: limit }),
          included: true,
        });
      }
      for (const feature of BOOLEAN_FEATURES) {
        const included = current[feature];
        // Lower tiers already listed what they include; show only what's new here, plus what's still missing.
        if (previous && included && previous[feature]) continue;
        lines.push({ key: feature, label: t(`tierFeatures.${feature}`), included });
      }
      return lines;
    },
    [t, tPlan],
  );

  const pendingName = pendingPlan ? cardName(pendingPlan) : "";
  const strong = (chunks: React.ReactNode) => <strong className="font-semibold text-fg">{chunks}</strong>;

  return (
    <div className="flex flex-col gap-6">
      <React.Suspense fallback={null}>
        <UpgradeParamsReader onChange={handleTabParam} />
      </React.Suspense>

      <PageHeader title={t("title")} description={t("description")} />

      <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as UpgradeTab)} className="gap-6">
        <TabsList variant="segmented" className="self-start">
          <TabsTrigger value="app">{t("tabs.app")}</TabsTrigger>
          <TabsTrigger value="whitelabel">{t("tabs.whitelabel")}</TabsTrigger>
          {/* Credit packs moved to Settings → Usage.
          <TabsTrigger value="credits">{t("tabs.credits")}</TabsTrigger> */}
        </TabsList>

        {!paddleConfigured && (
          <p role="status" className="rounded-md bg-warning-bg px-4 py-3 text-small text-fg-2">
            {t("checkoutOff")}
          </p>
        )}

        <TabsContent value="app">
          <ul className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
            {PLANS.map((plan) => (
              <PricingCard
                key={plan.key}
                plan={plan}
                name={cardName(plan)}
                description={t(`planCopy.${plan.key as PaidPlan}`)}
                price={displayPrice(plan.paddlePriceId, plan.defaultPrice)}
                features={planFeatures(plan.key as PaidPlan)}
                action={getPlanAction(plan.key as PaidPlan, activePlan)}
                paddleReady={paddleReady}
                paddleConfigured={paddleConfigured}
                onAction={handleCardAction}
              />
            ))}
          </ul>
        </TabsContent>

        <TabsContent value="whitelabel" className="flex flex-col gap-6">
          {/* The sales kit ships with a White Label licence; owners go straight in. */}
          <section className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <span
                aria-hidden
                className="grid size-10 shrink-0 place-items-center rounded-md bg-signal text-signal-ink"
              >
                <FolderDownIcon className="size-[18px]" />
              </span>
              <div className="flex min-w-0 flex-col gap-0.5">
                <h2 className="text-h3 text-fg">{t("kit.title")}</h2>
                <p className="text-small text-fg-2">{t("kit.body")}</p>
              </div>
            </div>
            <Button variant="primary" className="shrink-0" onClick={openMarketingAssets}>
              <FolderDownIcon />
              {/* {canAccessMarketingAssets ? t("kit.open") : t("kit.view")} */}
              {t("kit.open")}
            </Button>
          </section>

          <ul className="grid items-stretch gap-5 md:grid-cols-2 xl:grid-cols-3">
            {WHITELABEL_PLANS.map((plan) => {
              const seats = WHITE_LABEL_TIERS[plan.key as WhiteLabelTier].seats;
              return (
                <PricingCard
                  key={plan.key}
                  plan={plan}
                  name={cardName(plan)}
                  description={
                    seats ? t("whiteLabelPlans.seats", { count: seats }) : t("whiteLabelPlans.unlimitedSeats")
                  }
                  price={displayPrice(plan.paddlePriceId, plan.defaultPrice)}
                  features={WHITELABEL_FEATURES.map((key) => ({
                    key,
                    label: t(`features.${key}`, { seats: seats ?? 0 }),
                    included: true,
                  }))}
                  // White Label licences always show as a purchase.
                  action="upgrade"
                  paddleReady={paddleReady}
                  paddleConfigured={paddleConfigured}
                  onAction={handleCardAction}
                />
              );
            })}
          </ul>
        </TabsContent>

        {/* Credit packs moved to Settings → Usage (shown under "How you pay for live search data").
        <TabsContent value="credits" className="flex flex-col gap-4">
          <p className="text-small text-fg-2">{t("creditPacks.intro")}</p>
          <ul className="grid items-stretch gap-5 sm:grid-cols-2 xl:grid-cols-5">
            {CREDIT_PACK_KEYS.map((pack) => (
              <CreditPackCard
                key={pack}
                name={t(`creditPacks.${pack}`)}
                credits={CREDIT_PACKS[pack].credits}
                price={displayPrice(CREDIT_PACK_PRICE_IDS[pack], CREDIT_PACKS[pack].price)}
                onSale={CREDIT_PACKS_ON_SALE && Boolean(CREDIT_PACK_PRICE_IDS[pack])}
                paddleReady={paddleReady}
                onBuy={() => openCheckout(CREDIT_PACK_PRICE_IDS[pack])}
              />
            ))}
          </ul>
        </TabsContent> */}
      </Tabs>

      {/* White Label gate off for testing the custom domain flow; restore before launch.
      <WhiteLabelUpgradeDialog open={isWhiteLabelUpgradeOpen} onOpenChange={setIsWhiteLabelUpgradeOpen} /> */}

      {/* Only for accounts still on a legacy recurring plan: stop it, then buy the one-time plan. */}
      <ConfirmDialog
        open={pendingPlan !== null}
        onOpenChange={(open) => {
          if (!open && !isProcessing) setPendingPlan(null);
        }}
        tone="primary"
        title={t("confirm.upgradeTitle", { plan: pendingName })}
        description={t.rich("confirm.upgradeBody", { plan: activePlanLabel, next: pendingName, strong })}
        cancelLabel={t("confirm.keep")}
        confirmLabel={t("confirm.cancelUpgrade")}
        isPending={isProcessing}
        onConfirm={confirmPlanChange}
      />
    </div>
  );
}

function PricingCard({
  plan,
  name,
  description,
  price,
  features,
  action,
  paddleReady,
  paddleConfigured,
  onAction,
}: {
  plan: PlanCard;
  name: string;
  description: string;
  /** Formatted price; undefined while Paddle loads (skeleton); null when none is set yet. */
  price: string | null | undefined;
  features: FeatureLine[];
  action: PlanAction;
  paddleReady: boolean;
  paddleConfigured: boolean;
  onAction: (plan: PlanCard) => void;
}) {
  const t = useTranslations("account.upgrade");
  const isCurrent = action === "current";
  const isIncluded = action === "included";
  const disabled = isCurrent || isIncluded || !paddleReady;

  const label = isCurrent
    ? t("card.current")
    : isIncluded
      ? t("card.includedInPlan")
      : !paddleConfigured
        ? t("card.checkoutOff")
        : !paddleReady
          ? t("card.loading")
          : plan.isAddon
            ? t("card.choose", { plan: name })
            : t("card.upgrade", { plan: name });

  return (
    <li className="flex">
      <Card className={cn("relative w-full gap-5 p-6", plan.popular && "border-signal ring-1 ring-signal")}>
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-h2 text-fg">{name}</h3>
          {plan.popular && (
            <Badge variant="signal" shape="pill">
              {t("card.popular")}
            </Badge>
          )}
          {isCurrent && (
            <Badge variant="success" shape="pill">
              {t("card.active")}
            </Badge>
          )}
        </div>
        <p className="-mt-3 text-small text-fg-2">{description}</p>

        <div className="flex flex-col gap-1">
          <div className="flex items-end gap-2">
            {price === undefined ? (
              <>
                <Skeleton className="h-11 w-28" />
                <span className="sr-only">{t("card.loading")}</span>
              </>
            ) : price != null ? (
              <>
                <span className="text-metric-xl text-fg">{price}</span>
                <span className="mb-1.5 text-small text-fg-3">{t("card.oneTime")}</span>
              </>
            ) : (
              <span className="text-h2 text-fg-2">{t("card.pricePending")}</span>
            )}
          </div>
          <p className="min-h-4 text-caption text-blue">
            {plan.isAddon ? t("card.oneTimeLicence") : t("card.lifetimeAccess")}
          </p>
        </div>

        <ul className="flex flex-1 flex-col gap-2.5">
          {features.map((item) => (
            <li
              key={item.key}
              className={cn("flex items-start gap-2 text-small", item.included ? "text-fg" : "text-fg-3")}
            >
              {item.included ? (
                <CheckIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-success" />
              ) : (
                <XIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-fg-3" />
              )}
              <span className={cn(!item.included && "line-through")}>{item.label}</span>
              <span className="sr-only">{item.included ? t("card.included") : t("card.notIncluded")}</span>
            </li>
          ))}
        </ul>

        <Button
          variant={isCurrent || isIncluded ? "secondary" : plan.variant}
          className="w-full"
          disabled={disabled}
          onClick={() => onAction(plan)}
        >
          {label}
        </Button>
      </Card>
    </li>
  );
}

/* Credit packs moved to Settings → Usage.
function CreditPackCard({
  name,
  credits,
  price,
  onSale,
  paddleReady,
  onBuy,
}: {
  name: string;
  credits: number;
  price: string | null;
  // False until credit packs launch (see CREDIT_PACKS_ON_SALE) or while the pack has no Paddle price ID.
  onSale: boolean;
  paddleReady: boolean;
  onBuy: () => void;
}) {
  const t = useTranslations("account.upgrade");
  const format = useFormatter();

  return (
    <li className="flex">
      <Card className="w-full gap-4 p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-h3 text-fg">{name}</h3>
          {!onSale && (
            <Badge variant="neutral" shape="pill">
              {t("creditPacks.comingSoon")}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2 text-fg">
          <CoinsIcon aria-hidden className="size-4 shrink-0 text-fg-3" />
          <span className="num text-body-lg">
            {t("creditPacks.credits", { count: credits, formatted: format.number(credits, "integer") })}
          </span>
        </div>
        <div className="flex flex-1 items-end gap-2">
          {price != null ? (
            <>
              <span className="text-metric text-fg">{price}</span>
              <span className="mb-1 text-small text-fg-3">{t("card.oneTime")}</span>
            </>
          ) : (
            <span className="text-body-lg text-fg-2">{t("card.pricePending")}</span>
          )}
        </div>
        <Button variant="secondary" className="w-full" disabled={!onSale || !paddleReady} onClick={onBuy}>
          {onSale ? t("creditPacks.buy") : t("creditPacks.comingSoon")}
        </Button>
      </Card>
    </li>
  );
}
*/
