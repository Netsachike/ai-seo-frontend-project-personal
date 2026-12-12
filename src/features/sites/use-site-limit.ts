"use client";

import type * as React from "react";

import { usePlanGate } from "@/features/account/use-plan-gate";
import { useSites } from "@/features/workspace/hooks";

/**
 * Click handler for "Add site" links: lets the click through while the plan
 * has room for another site, otherwise cancels it and opens the upgrade
 * dialog. Counts the sites in the given workspace. Site setup checks again
 * before creating, against the workspace the site actually goes into.
 */
export function useSiteLimitGuard(workspaceId: number | undefined) {
  const gate = usePlanGate();
  const sites = useSites(workspaceId);
  return (event: React.MouseEvent) => {
    if (gate.guardLimit("websites", sites.data?.length ?? 0)) return;
    event.preventDefault();
  };
}
