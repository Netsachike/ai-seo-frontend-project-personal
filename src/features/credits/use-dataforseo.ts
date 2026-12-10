"use client";

import { AxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isApiConfigured } from "@/services/api/api";
import dataForSeoService from "@/services/dataforseo";
import workspaceService from "@/services/workspaces";
import type { DataForSeoBillingMode, DataForSeoCredentialsPayload, DataForSeoStatusResponse } from "@/types/types";
import { workspaceKeys } from "@/lib/api/query-keys";
import { accountKeys } from "@/features/account/query-keys";
import { useSessionUser } from "@/features/account/use-session-user";

/** Opens the DataForSEO connect dialog from anywhere (the Usage tab, a button). */
export const DATAFORSEO_CONNECT_EVENT = "rankoya:dataforseo-connect";

export function openDataForSeoConnect() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DATAFORSEO_CONNECT_EVENT));
}

export const DEFAULT_BILLING_MODE: DataForSeoBillingMode = "rankoya_credits";

/** A 404/405 means the backend hasn't shipped the route yet: show "not available yet", not an error. */
export function isNotAvailableYet(error: unknown) {
  return error instanceof AxiosError && (error.response?.status === 404 || error.response?.status === 405);
}

/**
 * The active workspace's DataForSEO connection (`GET /dataforseo/credentials/status`)
 * and billing mode (`currentWorkspace.dataforseo_billing_mode` on `GET /workspace`,
 * the same query the workspace switcher uses).
 */
export function useDataForSeoStatus() {
  const session = useSessionUser();
  const enabled = isApiConfigured && Boolean(session?.id);
  const query = useQuery({
    queryKey: accountKeys.dataForSeo(),
    queryFn: dataForSeoService.getStatus,
    enabled,
    retry: false,
    staleTime: 60_000,
  });
  const workspace = useQuery({
    queryKey: workspaceKeys.list(),
    queryFn: workspaceService.getAllWorkspaces,
    enabled,
    select: (response) => {
      const current = Array.isArray(response.currentWorkspace)
        ? response.currentWorkspace[0]
        : response.currentWorkspace;
      return current?.dataforseo_billing_mode ?? null;
    },
  });
  const connected = Boolean(query.data?.connected);
  const billingMode: DataForSeoBillingMode = workspace.data ?? DEFAULT_BILLING_MODE;
  return {
    ...query,
    isPending: query.isPending || workspace.isPending,
    enabled,
    connected,
    billingMode,
    unavailable: isNotAvailableYet(query.error),
  };
}

/**
 * Saves the login and password, then re-reads the status. The backend stores
 * them without testing them against DataForSEO, so "connected" means saved;
 * wrong details only show up when a lookup runs.
 */
export function useConnectDataForSeo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: DataForSeoCredentialsPayload): Promise<DataForSeoStatusResponse> => {
      const saved = await dataForSeoService.saveCredentials(payload);
      if (saved.connected) return { status: saved.status, connected: true };
      return dataForSeoService.getStatus();
    },
    onSuccess: (status) => {
      queryClient.setQueryData<DataForSeoStatusResponse>(accountKeys.dataForSeo(), status);
    },
  });
}

/**
 * Disconnects the workspace's account. The backend leaves the billing mode as
 * it was, and lookups fail on `own_account` with no credentials, so billing
 * goes back to Rankoya credits first.
 */
export function useDisconnectDataForSeo() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (currentMode: DataForSeoBillingMode) => {
      if (currentMode === "own_account") await dataForSeoService.setBillingMode("rankoya_credits");
      return dataForSeoService.deleteCredentials();
    },
    onSuccess: () => {
      queryClient.setQueryData<DataForSeoStatusResponse>(accountKeys.dataForSeo(), (old) => ({
        status: old?.status ?? "success",
        connected: false,
      }));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: accountKeys.dataForSeo() });
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.list() });
    },
  });
}

export function useSetBillingMode() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: dataForSeoService.setBillingMode,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: workspaceKeys.list() });
      void queryClient.invalidateQueries({ queryKey: accountKeys.credits() });
    },
  });
}
