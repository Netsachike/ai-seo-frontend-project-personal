"use client";

import * as React from "react";
import { create } from "zustand";

import type { BooleanFeature, CountedResource } from "@/config/entitlements";
import { bypassesPlanGates, can, getSessionPlan, isAtLimit, limitFor, type PlanName } from "@/lib/plan-core";
import { useSessionUser } from "./use-session-user";

/** What the upgrade dialog explains: a locked feature, or a counted limit that has been reached. */
export type UpgradeReason = { feature: BooleanFeature } | { resource: CountedResource; used: number };

type UpgradeStore = {
  reason: UpgradeReason | null;
  open: (reason: UpgradeReason) => void;
  close: () => void;
};

export const useUpgradeStore = create<UpgradeStore>((set) => ({
  reason: null,
  open: (reason) => set({ reason }),
  close: () => set({ reason: null }),
}));

/** Opens the upgrade dialog from anywhere (also outside React). */
export const openUpgrade = (reason: UpgradeReason) => useUpgradeStore.getState().open(reason);

/**
 * Plan checks for the signed-in user, read from the session cookie. The
 * backend doesn't enforce plans yet, so these are the only block for now.
 *
 * `guard` / `guardLimit` return true when the action may go ahead; otherwise
 * they open the upgrade dialog and return false. While the cookie is still
 * being read (first render) everything is allowed, so nothing flashes locked.
 */
export function usePlanGate() {
  const session = useSessionUser();
  return React.useMemo(() => {
    const ready = session !== undefined;
    const allows = (feature: BooleanFeature) => !ready || can(session, feature);
    const blocksAt = (resource: CountedResource, used: number) => ready && isAtLimit(session, resource, used);
    return {
      ready,
      plan: getSessionPlan(session) as PlanName,
      isAdmin: bypassesPlanGates(session),
      can: allows,
      limit: (resource: CountedResource) => limitFor(session, resource),
      isAtLimit: blocksAt,
      guard: (feature: BooleanFeature) => {
        if (allows(feature)) return true;
        openUpgrade({ feature });
        return false;
      },
      guardLimit: (resource: CountedResource, used: number) => {
        if (!blocksAt(resource, used)) return true;
        openUpgrade({ resource, used });
        return false;
      },
    };
  }, [session]);
}
