"use client";

import * as React from "react";
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";

import type { User } from "@/types/types";
import creditsService from "@/services/credits";
import { accountKeys } from "@/features/account/query-keys";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/** Backend limits (RankoyaCreditController). */
const MAX_CREDITS = 1_000_000;
const MIN_REASON = 3;

/**
 * Adds or deducts Rankoya credits (`POST /admin/users/{user}/rankoya-credits/add|deduct`).
 * Shows the user's current balance (`GET /admin/users/{user}/rankoya-credits`);
 * a deduction can't exceed it when it's known. Whole numbers, 1 or more, with a
 * required reason that lands in the wallet history.
 */
export function CreditsDialog({
  mode,
  isOpen,
  user,
  isSubmitting = false,
  onClose,
  onSubmit,
}: {
  mode: "add" | "deduct";
  isOpen: boolean;
  user: User | null;
  isSubmitting?: boolean;
  onClose: () => void;
  onSubmit: (credits: number, reason: string) => Promise<void>;
}) {
  const t = useTranslations(`admin.users.credits.${mode}`);
  const tShared = useTranslations("admin.users.credits");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [amount, setAmount] = React.useState("");
  const [reason, setReason] = React.useState("");
  const [error, setError] = React.useState<string | null>(null);
  const [reasonError, setReasonError] = React.useState<string | null>(null);

  const wallet = useQuery({
    queryKey: accountKeys.adminUserWallet(user?.id ?? 0),
    queryFn: () => creditsService.getUserCredits(user!.id),
    enabled: isOpen && Boolean(user),
    retry: false,
    staleTime: 0,
  });
  const available = wallet.data?.available_credits;
  const max = mode === "deduct" && available !== undefined ? available : MAX_CREDITS;

  // Start from the defaults each time the dialog opens.
  const [openFor, setOpenFor] = React.useState<User | null>(null);
  if (isOpen && user && openFor !== user) {
    setOpenFor(user);
    setAmount(mode === "add" ? "20" : "");
    setReason("");
    setError(null);
    setReasonError(null);
  }
  if (!isOpen && openFor) setOpenFor(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const credits = Number(amount);
    const validAmount = amount.trim() !== "" && Number.isInteger(credits) && credits >= 1 && credits <= max;
    const trimmedReason = reason.trim();
    setError(
      validAmount
        ? null
        : mode === "deduct" && available !== undefined && credits > available
          ? t("tooMany", { available: format.number(available, "integer") })
          : t("invalid"),
    );
    const validReason = trimmedReason.length >= MIN_REASON;
    setReasonError(validReason ? null : tShared("reasonRequired"));
    if (!validAmount || !validReason) return;
    await onSubmit(credits, trimmedReason);
  }

  return (
    <Dialog open={isOpen && Boolean(user)} onOpenChange={(next) => !next && !isSubmitting && onClose()}>
      <DialogContent className="max-w-[420px]">
        <form className="flex flex-col gap-5" onSubmit={handleSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription dir="ltr" className="text-start">
              {user?.email}
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center justify-between rounded-md bg-bg px-3 py-2.5 text-small">
            <span className="text-fg-2">{tShared("current")}</span>
            {wallet.isPending && wallet.fetchStatus !== "idle" ? (
              <Skeleton className="h-4 w-12" />
            ) : available !== undefined ? (
              <span className="num font-semibold text-fg tabular-nums">{format.number(available, "integer")}</span>
            ) : (
              <span className="text-fg-3">{tShared("currentUnknown")}</span>
            )}
          </div>

          <FormField label={t("label")} helper={t("helper")} error={error ?? undefined}>
            {(props) => (
              <Input
                {...props}
                type="number"
                inputMode="numeric"
                min={1}
                max={max}
                step={1}
                className="num"
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
              />
            )}
          </FormField>
          <FormField label={tShared("reason")} helper={tShared("reasonHelper")} error={reasonError ?? undefined}>
            {(props) => (
              <Input
                {...props}
                maxLength={500}
                placeholder={t("reasonPlaceholder")}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            )}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="secondary" disabled={isSubmitting} onClick={onClose}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" variant={mode === "deduct" ? "destructive" : "primary"} loading={isSubmitting}>
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
