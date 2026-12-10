import api from "./api/api";
import type {
  DataForSeoBillingMode,
  DataForSeoBillingModeResponse,
  DataForSeoCredentialsPayload,
  DataForSeoStatusResponse,
} from "@/types/types";

/**
 * The active workspace's own DataForSEO account (WorkSpaceController in the
 * backend). Accounts get free Rankoya credits; once those run out the
 * workspace owner can save their own DataForSEO login and bill lookups to it.
 * Saving, disconnecting and changing the billing mode are owner-only (403).
 */
const dataForSeoService = {
  /** Answers `{ status, message, connected: true }`. */
  saveCredentials: async (payload: DataForSeoCredentialsPayload) => {
    const response = await api.post<DataForSeoStatusResponse & { message: string }>("/dataforseo/credentials", payload);
    return response.data;
  },

  getStatus: async (): Promise<DataForSeoStatusResponse> => {
    const response = await api.get<DataForSeoStatusResponse>("/dataforseo/credentials/status");
    return response.data;
  },

  /** Clears the login and password. It does not reset the billing mode: callers switch to credits first. */
  deleteCredentials: async () => {
    const response = await api.delete<DataForSeoStatusResponse & { message: string }>("/dataforseo/credentials");
    return response.data;
  },

  setBillingMode: async (billingMode: DataForSeoBillingMode): Promise<DataForSeoBillingModeResponse> => {
    const response = await api.post<DataForSeoBillingModeResponse>("/dataforseo/billing-mode", {
      billing_mode: billingMode,
    });
    return response.data;
  },
};

export default dataForSeoService;
