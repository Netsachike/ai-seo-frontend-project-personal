import api from "./api/api";
import type {
  AppSumoActivatePayload,
  AppSumoActivateResponse,
  AppSumoOAuthPayload,
  AppSumoOAuthResponse,
} from "@/types/types";

/**
 * AppSumo license activation, the same two calls Flowcasta and Crewhir make.
 * AppSumo sends the buyer to `/appsumo/activate?code=…`; the code is traded for
 * the license, then the license and the new account's details create the
 * account and sign it in.
 */
const appSumoService = {
  /** The license behind the `code` on AppSumo's redirect. */
  license: async (payload: AppSumoOAuthPayload) =>
    (await api.post<AppSumoOAuthResponse>("/appsumo/oauth", payload)).data,

  /** Creates the account on the license. Answers with the user and a token, like login. */
  activate: async (payload: AppSumoActivatePayload) =>
    (await api.post<AppSumoActivateResponse>("/appsumo/activate", payload)).data,
};

export default appSumoService;
