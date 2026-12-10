import api from "./api/api";
import type {
  AdminRankoyaCreditsAdjustResponse,
  AdminRankoyaCreditsResponse,
  AdminUserCredits,
  AdminUsersWithRankoyaCreditsResponse,
  ApiSuccess,
  CreditBalance,
  RankoyaCreditsAdjustPayload,
} from "@/types/types";

/** Largest page the wallet list allows. */
const WALLETS_PER_PAGE = 100;

/**
 * Rankoya credits: the wallet that paid DataForSEO calls spend (keyword
 * discovery, SERP research, backlinks) while the workspace bills Rankoya
 * credits. Admin routes: RankoyaCreditController in the backend.
 */
const creditsService = {
  /**
   * The logged-in user's credit wallet and their last 10 paid tasks.
   * Paid calls bill the workspace owner, so a team member sees their own
   * (usually empty) wallet, not the owner's.
   */
  getBalance: async (): Promise<CreditBalance> => {
    const response = await api.get<ApiSuccess<CreditBalance>>("/credits/balance");
    return response.data.data;
  },

  /** Admin: adds credits (`POST /admin/users/{user}/rankoya-credits/add`). */
  addCredits: async (userId: number, payload: RankoyaCreditsAdjustPayload) => {
    const response = await api.post<AdminRankoyaCreditsAdjustResponse>(
      `/admin/users/${userId}/rankoya-credits/add`,
      payload,
    );
    return response.data;
  },

  /**
   * Admin: removes available credits (`POST /admin/users/{user}/rankoya-credits/deduct`).
   * 422 with `available_credits` when the user has fewer available than asked.
   */
  deductCredits: async (userId: number, payload: RankoyaCreditsAdjustPayload) => {
    const response = await api.post<AdminRankoyaCreditsAdjustResponse>(
      `/admin/users/${userId}/rankoya-credits/deduct`,
      payload,
    );
    return response.data;
  },

  /** Admin: one user's balance (`GET /admin/users/{user}/rankoya-credits`). No wallet yet answers 0s. */
  getUserCredits: async (userId: number): Promise<AdminUserCredits> => {
    const response = await api.get<AdminRankoyaCreditsResponse>(`/admin/users/${userId}/rankoya-credits`);
    const { user, rankoya_credits: credits } = response.data;
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      available_credits: credits.available,
      reserved_credits: credits.reserved,
    };
  },

  /**
   * Admin: every user that has a wallet (`GET /admin/users-with-rankoya-credits`),
   * optionally filtered by name or email. The list is ordered by last wallet
   * change, not like the users table, so every page is read and matched by id.
   * Users with no wallet aren't listed: they have 0 credits.
   */
  usersWithCredits: async (search?: string): Promise<AdminUserCredits[]> => {
    const rows: AdminUserCredits[] = [];
    let page = 1;
    let lastPage = 1;
    do {
      const response = await api.get<AdminUsersWithRankoyaCreditsResponse>("/admin/users-with-rankoya-credits", {
        params: { page, per_page: WALLETS_PER_PAGE, ...(search ? { search } : {}) },
      });
      const wallets = response.data.wallets;
      for (const row of wallets?.data ?? []) {
        rows.push({
          id: row.user_id,
          name: row.name ?? "",
          email: row.email ?? "",
          available_credits: row.available_credits,
          reserved_credits: row.reserved_credits,
        });
      }
      lastPage = wallets?.last_page ?? page;
      page += 1;
    } while (page <= lastPage);
    return rows;
  },
};

export default creditsService;
