"use client";

import * as React from "react";
import { useTranslations } from "next-intl";

import { toast } from "@/lib/toast";
import { getErrorMessage } from "@/lib/errors";
import { PaddleContext } from "@/providers/paddle-provider";
import { useSessionUser } from "@/features/account/use-session-user";

/**
 * Opens the Paddle overlay checkout for a one-time price. `customData` lets
 * the backend webhook attribute the payment to the user (and, for credits,
 * the workspace). The page reloads when the overlay closes (lib/paddle.ts).
 */
export function usePaddleCheckout() {
  const t = useTranslations("account.upgrade");
  const { paddle, paddleReady } = React.useContext(PaddleContext);
  const sessionUser = useSessionUser();

  return React.useCallback(
    (priceId: string) => {
      if (!priceId) {
        toast.error(t("errors.noPrice"));
        return;
      }
      if (!paddle || !paddleReady) {
        toast.error(t("errors.notReady"));
        return;
      }
      try {
        paddle.Checkout.open({
          items: [{ priceId, quantity: 1 }],
          customer: { email: sessionUser?.email ?? "" },
          customData: {
            userId: sessionUser?.id,
            email: sessionUser?.email,
            workspaceId: sessionUser?.active_workspace_id,
          },
          settings: {
            theme: document.documentElement.classList.contains("dark") ? "dark" : "light",
            displayMode: "overlay",
            variant: "one-page",
          },
        });
      } catch (error) {
        toast.error(getErrorMessage(error, t("errors.checkout")));
      }
    },
    [paddle, paddleReady, sessionUser, t],
  );
}
