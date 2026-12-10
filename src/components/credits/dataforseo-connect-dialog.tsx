"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2Icon, KeyRoundIcon, LoaderCircleIcon, PlugZapIcon, TriangleAlertIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { getErrorMessage } from "@/lib/errors";
import { toast } from "@/lib/toast";
import { CREDITS_EXHAUSTED_EVENT } from "@/services/api/api";
import { accountHref } from "@/features/account/routes";
import {
  DATAFORSEO_CONNECT_EVENT,
  isNotAvailableYet,
  useConnectDataForSeo,
  useDataForSeoStatus,
  useSetBillingMode,
} from "@/features/credits/use-dataforseo";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Reason = "exhausted" | "manual";
type View = "form" | "checking" | "connected" | "failed" | "switch";

/**
 * Connects the workspace's own DataForSEO account. Opens by itself when a
 * billed action is refused for lack of credits (402), or on demand from the
 * Usage tab. After saving it checks the connection in the background and
 * shows the result here; the user then closes it and keeps working.
 *
 * Mounted once in the app shell.
 */
export function DataForSeoConnectDialog() {
  const t = useTranslations("account.dataforseo.connect");
  const tCommon = useTranslations("common");
  const [open, setOpen] = React.useState(false);
  const [reason, setReason] = React.useState<Reason>("manual");
  const [view, setView] = React.useState<View>("form");
  const [login, setLogin] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [useForBilling, setUseForBilling] = React.useState(true);
  const [formError, setFormError] = React.useState<string | null>(null);

  const status = useDataForSeoStatus();
  const connect = useConnectDataForSeo();
  const setBillingMode = useSetBillingMode();

  // Latest connection state for the event handlers, without re-subscribing.
  const alreadyUsable = React.useRef(false);
  const billingIsOwn = React.useRef(false);
  React.useEffect(() => {
    alreadyUsable.current = status.connected;
    billingIsOwn.current = status.billingMode === "own_account";
  }, [status.connected, status.billingMode]);

  React.useEffect(() => {
    const openFor = (next: Reason) => () => {
      // Already paying with their own account: a 402 isn't about Rankoya credits.
      if (next === "exhausted" && billingIsOwn.current && alreadyUsable.current) return;
      setReason(next);
      setView(next === "exhausted" && alreadyUsable.current ? "switch" : "form");
      setLogin("");
      setPassword("");
      setUseForBilling(true);
      setFormError(null);
      setOpen(true);
    };
    const onExhausted = openFor("exhausted");
    const onManual = openFor("manual");
    window.addEventListener(CREDITS_EXHAUSTED_EVENT, onExhausted);
    window.addEventListener(DATAFORSEO_CONNECT_EVENT, onManual);
    return () => {
      window.removeEventListener(CREDITS_EXHAUSTED_EVENT, onExhausted);
      window.removeEventListener(DATAFORSEO_CONNECT_EVENT, onManual);
    };
  }, []);

  const busy = view === "checking" || setBillingMode.isPending;

  async function switchBilling() {
    try {
      await setBillingMode.mutateAsync("own_account");
      toast.success(t("switched"));
      setOpen(false);
    } catch (error) {
      setFormError(isNotAvailableYet(error) ? t("notAvailable") : getErrorMessage(error, t("switchFailed")));
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!login.trim() || !password) {
      setFormError(t("required"));
      return;
    }
    setFormError(null);
    setView("checking");
    try {
      const result = await connect.mutateAsync({ login: login.trim(), password });
      if (!result.connected) {
        setView("failed");
        return;
      }
      if (useForBilling) {
        try {
          await setBillingMode.mutateAsync("own_account");
        } catch {
          // Connected but the mode didn't switch: they can switch it in Settings → Usage.
          toast.error(t("switchFailed"));
        }
      }
      setPassword("");
      setView("connected");
    } catch (error) {
      setView("form");
      setFormError(isNotAvailableYet(error) ? t("notAvailable") : getErrorMessage(error, t("saveFailed")));
    }
  }

  const title =
    view === "connected"
      ? t("connectedTitle")
      : view === "failed"
        ? t("failedTitle")
        : view === "switch"
          ? t("switchTitle")
          : reason === "exhausted"
            ? t("exhaustedTitle")
            : t("title");

  const description =
    view === "connected"
      ? t("connectedBody")
      : view === "failed"
        ? t("failedBody")
        : view === "switch"
          ? t("switchBody")
          : reason === "exhausted"
            ? t("exhaustedBody")
            : t("body");

  return (
    <Dialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
      <DialogContent className="max-w-[460px]">
        <DialogHeader>
          <span aria-hidden className="mb-1 grid size-10 place-items-center rounded-md bg-surface-2 text-fg">
            {view === "connected" ? (
              <CheckCircle2Icon className="size-5 text-success" />
            ) : view === "failed" ? (
              <TriangleAlertIcon className="size-5 text-warning" />
            ) : (
              <PlugZapIcon className="size-5" />
            )}
          </span>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        {view === "form" || view === "checking" ? (
          <form className="flex flex-col gap-4" onSubmit={handleSubmit} noValidate>
            <FormField label={t("login")} helper={t("loginHelper")}>
              {(props) => (
                <Input
                  {...props}
                  type="email"
                  autoComplete="off"
                  dir="ltr"
                  disabled={view === "checking"}
                  value={login}
                  onChange={(event) => setLogin(event.target.value)}
                />
              )}
            </FormField>
            <FormField label={t("password")} helper={t("passwordHelper")} error={formError ?? undefined}>
              {(props) => (
                <Input
                  {...props}
                  type="password"
                  autoComplete="new-password"
                  dir="ltr"
                  disabled={view === "checking"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              )}
            </FormField>
            <div className="flex items-start gap-2">
              <Checkbox
                id="dataforseo-use-for-billing"
                checked={useForBilling}
                disabled={view === "checking"}
                onCheckedChange={(checked) => setUseForBilling(checked === true)}
              />
              <Label htmlFor="dataforseo-use-for-billing" className="text-small font-normal text-fg-2">
                {t("useForBilling")}
              </Label>
            </div>
            {view === "checking" && (
              <p role="status" className="flex items-center gap-2 text-small text-fg-2">
                <LoaderCircleIcon aria-hidden className="size-4 animate-spin" />
                {t("checking")}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" variant="primary" loading={view === "checking"}>
                <KeyRoundIcon />
                {t("submit")}
              </Button>
            </DialogFooter>
          </form>
        ) : view === "switch" ? (
          <>
            {formError && <p className="text-small text-danger">{formError}</p>}
            <DialogFooter>
              <Button type="button" variant="secondary" disabled={busy} onClick={() => setOpen(false)}>
                {t("notNow")}
              </Button>
              <Button type="button" variant="primary" loading={setBillingMode.isPending} onClick={switchBilling}>
                {t("switchCta")}
              </Button>
            </DialogFooter>
          </>
        ) : view === "failed" ? (
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              {tCommon("close")}
            </Button>
            <Button type="button" variant="primary" onClick={() => setView("form")}>
              {t("tryAgain")}
            </Button>
          </DialogFooter>
        ) : (
          <DialogFooter>
            <Button asChild variant="secondary">
              <Link href={accountHref.settings("usage")} onClick={() => setOpen(false)}>
                {t("openUsage")}
              </Link>
            </Button>
            <Button type="button" variant="primary" onClick={() => setOpen(false)}>
              {t("done")}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
