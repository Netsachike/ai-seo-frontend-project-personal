"use client";

import Link from "next/link";
import { LockIcon } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { PLAN_PRICES } from "@/config/pricing";
import { cheapestPlanFor } from "@/lib/plan-core";
import { accountHref } from "@/features/account/routes";
import { usePlanGate, useUpgradeStore, type UpgradeReason } from "@/features/account/use-plan-gate";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * The one upgrade prompt: opened by `usePlanGate().guard` / `guardLimit` when
 * a plan doesn't include a feature or a limit has been reached. Separate from
 * the credits prompt: a plan decides what you can do, credits pay for it.
 */
export function UpgradeDialog() {
  const reason = useUpgradeStore((s) => s.reason);
  const close = useUpgradeStore((s) => s.close);
  return (
    <Dialog open={reason !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="max-w-[440px]">
        {reason && <UpgradeBody reason={reason} onClose={close} />}
      </DialogContent>
    </Dialog>
  );
}

function UpgradeBody({ reason, onClose }: { reason: UpgradeReason; onClose: () => void }) {
  const t = useTranslations("account.gate");
  const tPlans = useTranslations("account.plans");
  const format = useFormatter();
  const gate = usePlanGate();
  const target = cheapestPlanFor(reason);
  const current = tPlans(`${gate.plan}.label`);

  const title =
    "feature" in reason
      ? t("featureTitle", { feature: t(`features.${reason.feature}`) })
      : t(`limitTitle.${reason.resource}`);
  const body =
    "feature" in reason
      ? target
        ? t("featureBody", { feature: t(`features.${reason.feature}`), plan: tPlans(`${target}.label`) })
        : t("featureBodyContact")
      : t(`limitBody.${reason.resource}`, { plan: current, limit: gate.limit(reason.resource) ?? 0 });

  return (
    <>
      <DialogHeader>
        <span aria-hidden className="mb-1 grid size-10 place-items-center rounded-md bg-signal text-signal-ink">
          <LockIcon className="size-5" />
        </span>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{body}</DialogDescription>
      </DialogHeader>
      {target && target !== "free" && (
        <p className="rounded-lg border border-border bg-surface-2 px-4 py-3 text-small text-fg-2">
          {t("cheapest", {
            plan: tPlans(`${target}.label`),
            price: format.number(PLAN_PRICES[target], { style: "currency", currency: "USD", maximumFractionDigits: 0 }),
          })}
        </p>
      )}
      <DialogFooter>
        <Button onClick={onClose}>{t("notNow")}</Button>
        <Button asChild variant="primary">
          <Link href={accountHref.upgrade()} onClick={onClose}>
            {t("seePlans")}
          </Link>
        </Button>
      </DialogFooter>
    </>
  );
}
