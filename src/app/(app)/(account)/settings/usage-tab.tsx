"use client";

import * as React from "react";
import { CircleCheckIcon, CoinsIcon, KeyRoundIcon, PlugZapIcon, UnplugIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";
import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import type { DataForSeoBillingMode } from "@/types/types";
import { CREDIT_TOPUP_PRICE_IDS, type CreditTopUp } from "@/lib/paddle-config";
import { CREDIT_TOPUP_PRICES } from "@/config/pricing";
import { PaddleContext } from "@/providers/paddle-provider";
import { usePaddlePrices, useWholeDollars } from "@/features/account/use-paddle-prices";
import { usePaddleCheckout } from "@/features/account/use-paddle-checkout";
import {
  isNotAvailableYet,
  openDataForSeoConnect,
  useDataForSeoStatus,
  useDisconnectDataForSeo,
  useSetBillingMode,
} from "@/features/credits/use-dataforseo";
import { ConfirmDialog } from "@/components/account/confirm-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { CreditsTab } from "./credits-tab";

/**
 * Settings → Usage: how data is paid for (Rankoya credits or the user's own
 * DataForSEO account), the DataForSEO connection, then the credit wallet.
 */
export function UsageTab() {
  return (
    <div className="flex flex-col gap-6">
      <BillingModeCard />
      <DataForSeoCard />
      <CreditsTab />
    </div>
  );
}

const MODES: { value: DataForSeoBillingMode; icon: typeof CoinsIcon }[] = [
  { value: "rankoya_credits", icon: CoinsIcon },
  { value: "own_account", icon: KeyRoundIcon },
];

function BillingModeCard() {
  const t = useTranslations("account.dataforseo.billing");
  const status = useDataForSeoStatus();
  const setBillingMode = useSetBillingMode();

  async function choose(mode: DataForSeoBillingMode) {
    if (mode === status.billingMode) return;
    // Their own account needs a DataForSEO login first; the dialog switches billing once it connects.
    if (mode === "own_account" && !status.connected) {
      openDataForSeoConnect();
      return;
    }
    try {
      await setBillingMode.mutateAsync(mode);
      toast.success(t("saved"));
    } catch (error) {
      toast.error(isNotAvailableYet(error) ? t("notAvailable") : getErrorMessage(error, t("saveFailed")));
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-0.5">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
      </CardHeader>
      {status.enabled && status.isPending ? (
        <Skeleton className="h-24" />
      ) : (
        <RadioGroup
          value={status.billingMode}
          onValueChange={(value) => void choose(value as DataForSeoBillingMode)}
          disabled={setBillingMode.isPending || !status.enabled}
          className="grid gap-3 sm:grid-cols-2"
          aria-label={t("title")}
        >
          {MODES.map(({ value, icon: Icon }) => {
            const selected = status.billingMode === value;
            const id = `billing-mode-${value}`;
            return (
              <Label
                key={value}
                htmlFor={id}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-md border p-4 font-normal transition-colors",
                  selected ? "border-signal bg-surface-2" : "border-border hover:bg-surface-2",
                )}
              >
                <RadioGroupItem id={id} value={value} className="mt-0.5" />
                <span className="flex min-w-0 flex-col gap-1">
                  <span className="flex items-center gap-2 text-small font-semibold text-fg">
                    <Icon aria-hidden className="size-4 text-fg-3" />
                    {t(`${value}.label`)}
                  </span>
                  <span className="text-small text-fg-2">{t(`${value}.body`)}</span>
                  {value === "own_account" && !status.connected && (
                    <span className="text-caption text-fg-3">{t("own_account.needsConnection")}</span>
                  )}
                </span>
              </Label>
            );
          })}
        </RadioGroup>
      )}
      {status.enabled && !status.isPending && status.billingMode === "rankoya_credits" && <CreditTopUps />}
    </Card>
  );
}

const TOPUPS = Object.keys(CREDIT_TOPUP_PRICE_IDS) as CreditTopUp[];
const TOPUP_PRICE_IDS = Object.values(CREDIT_TOPUP_PRICE_IDS);

/**
 * One-time credit top-ups, shown while billing is on Rankoya credits. Prices
 * come from Paddle (skeleton while loading); the hardcoded amounts show only
 * when Paddle has no price. Each button opens the Paddle checkout overlay.
 */
function CreditTopUps() {
  const t = useTranslations("account.dataforseo.billing.packs");
  const { paddleReady, paddleConfigured } = React.useContext(PaddleContext);
  const prices = usePaddlePrices(TOPUP_PRICE_IDS);
  const wholeDollars = useWholeDollars();
  const openCheckout = usePaddleCheckout();

  return (
    <section aria-labelledby="credit-topups-title" className="flex flex-col gap-3 border-t border-border pt-4">
      <div className="flex flex-col gap-0.5">
        <h3 id="credit-topups-title" className="text-small font-semibold text-fg">
          {t("title")}
        </h3>
        <p className="text-small text-fg-2">{t("body")}</p>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TOPUPS.map((pack) => {
          const priceId = CREDIT_TOPUP_PRICE_IDS[pack];
          const live = prices.get(priceId);
          const loading = live === undefined;
          const price = live ?? wholeDollars(CREDIT_TOPUP_PRICES[pack]);
          const label = !priceId
            ? t("unavailable")
            : !paddleConfigured
              ? t("checkoutOff")
              : t("buy", { price });
          return (
            <li key={pack} className="flex flex-col gap-3 rounded-md border border-border p-4">
              <span className="flex items-center gap-2">
                <CoinsIcon aria-hidden className="size-4 shrink-0 text-fg-3" />
                {loading ? (
                  <>
                    <Skeleton className="h-7 w-16" />
                    <span className="sr-only">{t("loading")}</span>
                  </>
                ) : (
                  <span className="text-metric text-fg">{price}</span>
                )}
              </span>
              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                disabled={loading || !priceId || !paddleReady}
                onClick={() => openCheckout(priceId)}
              >
                {loading ? <Skeleton className="h-4 w-24" /> : label}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** The workspace's DataForSEO connection, with connect and disconnect. */
function DataForSeoCard() {
  const t = useTranslations("account.dataforseo.card");
  const status = useDataForSeoStatus();
  const disconnect = useDisconnectDataForSeo();
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  async function handleDisconnect() {
    try {
      await disconnect.mutateAsync(status.billingMode);
      toast.success(t("disconnected"));
      setConfirmOpen(false);
    } catch (error) {
      toast.error(isNotAvailableYet(error) ? t("notAvailable") : getErrorMessage(error, t("disconnectFailed")));
    }
  }

  const connected = status.connected;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-0.5">
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
      </CardHeader>

      {status.enabled && status.isPending ? (
        <Skeleton className="h-16" />
      ) : (
        <div className="flex flex-col gap-4 rounded-md border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <span
              aria-hidden
              className={cn(
                "grid size-10 shrink-0 place-items-center rounded-md",
                connected ? "bg-success-bg text-success" : "bg-surface-2 text-fg-2",
              )}
            >
              {connected ? <CircleCheckIcon className="size-5" /> : <PlugZapIcon className="size-5" />}
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-small font-semibold text-fg">{t("provider")}</span>
                <Badge variant={connected ? "success" : "neutral"} shape="pill">
                  {connected ? t("connected") : t("notConnected")}
                </Badge>
                {connected && status.billingMode === "own_account" && (
                  <Badge variant="blue" shape="pill">
                    {t("inUse")}
                  </Badge>
                )}
              </div>
              <p className="text-small text-fg-2">
                {status.unavailable ? t("unavailable") : connected ? t("connectedBody") : t("notConnectedBody")}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            {connected ? (
              <>
                <Button variant="secondary" size="sm" onClick={openDataForSeoConnect}>
                  <KeyRoundIcon />
                  {t("update")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setConfirmOpen(true)}>
                  <UnplugIcon />
                  {t("disconnect")}
                </Button>
              </>
            ) : (
              <Button variant="primary" size="sm" onClick={openDataForSeoConnect} disabled={!status.enabled}>
                <PlugZapIcon />
                {t("connect")}
              </Button>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={(open) => !disconnect.isPending && setConfirmOpen(open)}
        tone="danger"
        title={t("confirmTitle")}
        description={t("confirmBody")}
        cancelLabel={t("confirmKeep")}
        confirmLabel={t("disconnect")}
        isPending={disconnect.isPending}
        onConfirm={handleDisconnect}
      />
    </Card>
  );
}
