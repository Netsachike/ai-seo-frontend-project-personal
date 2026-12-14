"use client";

import { useQueries } from "@tanstack/react-query";

import type { Site } from "@/types/types";
import { publishingKeys, searchConsoleKeys } from "@/lib/api/query-keys";
import publishingService from "@/services/publishing";
import searchConsoleService from "@/services/search-console";
import { usePlanGate } from "@/features/account/use-plan-gate";
import { siteSlug } from "@/features/sites/site-utils";
import { useSites, useWorkspaces } from "@/features/workspace/hooks";
import { INTEGRATION_PROVIDERS, PROVIDERS, type IntegrationProvider } from "./catalog";
import { mapProviderAccounts, useProviderAccounts, type ProviderAccount } from "./connections";
import { useIntegrations } from "./store";

/** Providers that count toward the plan's integration limit: a feed is a link, and "soon" cards can't connect. */
const counts = (provider: IntegrationProvider) => PROVIDERS[provider].method !== "feed" && !PROVIDERS[provider].soon;

// Same rule as the Integrations page badge: any saved connection counts, whatever its last test said.
const connectedIn = (accounts: Record<IntegrationProvider, ProviderAccount[]>) =>
  INTEGRATION_PROVIDERS.filter((provider) => counts(provider) && accounts[provider].length > 0);

/**
 * Integrations and publishing sites across the whole account (every site in
 * the active workspace): the backend enforces the plan limits account-wide,
 * not per site. Reads each site's publishing and Search Console connections,
 * sharing the cache with the per-site pages.
 */
function useAccountIntegrationUsage() {
  const workspaces = useWorkspaces();
  const sites = useSites(workspaces.data?.active?.work_space_id);
  const local = useIntegrations((s) => s.connections);
  const list: Site[] = sites.data ?? [];

  const publishing = useQueries({
    queries: list.map((site) => ({
      queryKey: publishingKeys.connections(site.id),
      queryFn: async () => (await publishingService.connections(site.id)).data,
    })),
  });
  const gsc = useQueries({
    queries: list.map((site) => ({
      queryKey: searchConsoleKeys.overview(site.id),
      queryFn: async () => (await searchConsoleService.overview(site.id)).data,
    })),
  });

  // Browser-stored connections made for every site (no brandSlug) count once, not once per site.
  const siteLocal = local.filter((c) => c.brandSlug !== null);
  const sharedLocal = new Set(local.filter((c) => c.brandSlug === null && counts(c.provider)).map((c) => c.provider));

  let integrations = sharedLocal.size;
  let publishingSites = 0;
  list.forEach((site, index) => {
    const accounts = mapProviderAccounts(
      publishing[index]?.data,
      gsc[index]?.data?.connection,
      siteLocal,
      siteSlug(site),
    );
    const connected = connectedIn(accounts).filter((provider) => !sharedLocal.has(provider));
    integrations += connected.length;
    if (connected.some((provider) => PROVIDERS[provider].category === "platforms")) publishingSites += 1;
  });

  return {
    integrations,
    publishingSites,
    isPending:
      workspaces.isPending ||
      sites.isPending ||
      publishing.some((query) => query.isPending) ||
      gsc.some((query) => query.isPending),
  };
}

/**
 * Plan limits for connecting an integration to a site. Returns a check that
 * is true when connecting `provider` may go ahead, otherwise opens the upgrade
 * dialog and returns false.
 *
 * - Integrations: counted across the whole account, not just this site.
 *   Reconnecting a provider already connected here, and copying a feed link,
 *   don't add one.
 * - Website publishing: connecting a publishing platform makes this a site
 *   you publish to, unless it already is one; counted across the account.
 */
export function useIntegrationLimitGuard(siteId: number | undefined, brandSlug: string) {
  const gate = usePlanGate();
  const site = useProviderAccounts(siteId, brandSlug);
  const usage = useAccountIntegrationUsage();
  const connectedHere = connectedIn(site.accounts);
  const isConnectedHere = (provider: IntegrationProvider) => connectedHere.includes(provider);
  const publishesHere = connectedHere.some((provider) => PROVIDERS[provider].category === "platforms");

  return (provider: IntegrationProvider) => {
    const meta = PROVIDERS[provider];
    // Connections still loading: the count isn't known yet, so wait for it rather than let the click through.
    if (site.isPending || usage.isPending) return false;
    if (meta.method === "feed" || isConnectedHere(provider)) return true;
    if (meta.category === "platforms" && !publishesHere && !gate.guardLimit("publishingSites", usage.publishingSites)) {
      return false;
    }
    return gate.guardLimit("integrations", usage.integrations);
  };
}
