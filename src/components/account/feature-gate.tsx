"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import type { BooleanFeature } from "@/config/entitlements";
import { cheapestPlanFor } from "@/lib/plan-core";
import { usePlanGate } from "@/features/account/use-plan-gate";
import { LockedState } from "./locked-state";

/**
 * Shows `children` when the plan includes `feature`; otherwise a locked page
 * naming the cheapest plan that unlocks it, with a link to the plans.
 */
export function FeatureGate({ feature, children }: { feature: BooleanFeature; children: React.ReactNode }) {
  const t = useTranslations("account.gate");
  const tPlans = useTranslations("account.plans");
  const gate = usePlanGate();
  if (gate.can(feature)) return <>{children}</>;
  const target = cheapestPlanFor({ feature });
  const name = t(`features.${feature}`);
  return (
    <LockedState
      title={t("featureTitle", { feature: name })}
      body={target ? t("featureBody", { feature: name, plan: tPlans(`${target}.label`) }) : t("featureBodyContact")}
    />
  );
}
