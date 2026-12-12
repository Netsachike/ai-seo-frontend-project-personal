"use client";

import { usePlanGate } from "@/features/account/use-plan-gate";
import { INTEGRATION_PROVIDERS, PROVIDERS, type IntegrationProvider } from "./catalog";
import { useProviderAccounts } from "./connections";

/**
 * Plan limits for connecting an integration to a site. Returns a check that
 * is true when connecting `provider` may go ahead, otherwise opens the upgrade
 * dialog and returns false.
 *
 * - Integrations: counts the providers connected to this site; reconnecting
 *   one that is already connected, and copying a feed link, don't add one.
 * - Website publishing: a publishing platform makes this a site you publish
 *   to. Only this site's connections are known here, so it is counted as the
 *   first publishing site; that only blocks plans with no publishing (Free),
 *   and the site limit already keeps other plans within theirs.
 */
export function useIntegrationLimitGuard(siteId: number | undefined, brandSlug: string) {
  const gate = usePlanGate();
  const { accounts, isPending } = useProviderAccounts(siteId, brandSlug);
  // Same rule as the Integrations page badge: any saved connection counts, whatever its last test said.
  const isConnected = (provider: IntegrationProvider) => accounts[provider].length > 0 && !PROVIDERS[provider].soon;
  const connected = INTEGRATION_PROVIDERS.filter(
    (provider) => PROVIDERS[provider].method !== "feed" && isConnected(provider),
  ).length;

  return (provider: IntegrationProvider) => {
    const meta = PROVIDERS[provider];
    // Connections still loading: the count isn't known yet, so wait for it rather than let the click through.
    if (isPending) return false;
    if (meta.method === "feed" || isConnected(provider)) return true;
    if (meta.category === "platforms" && !gate.guardLimit("publishingSites", 0)) return false;
    return gate.guardLimit("integrations", connected);
  };
}
