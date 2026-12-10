/** React Query keys for the shared account pages (shared Netsach backend). */
export const accountKeys = {
  all: ["account"] as const,
  team: () => [...accountKeys.all, "team"] as const,
  credits: () => [...accountKeys.all, "credits"] as const,
  dataForSeo: () => [...accountKeys.all, "dataforseo"] as const,
  domains: () => [...accountKeys.all, "custom-domains"] as const,
  resellers: () => [...accountKeys.all, "resellers"] as const,
  adminUsers: (page: number, search: string) => [...accountKeys.all, "admin", "users", page, search] as const,
  /** `GET /admin/users-with-rankoya-credits`: every wallet ("all") or those matching a search. */
  adminUserCredits: (search: string) => [...accountKeys.all, "admin", "rankoya-credits", "list", search] as const,
  /** `GET /admin/users/{user}/rankoya-credits`. */
  adminUserWallet: (userId: number) => [...accountKeys.all, "admin", "rankoya-credits", "user", userId] as const,
  adminDashboard: () => [...accountKeys.all, "admin", "dashboard"] as const,
  campaigns: () => [...accountKeys.all, "admin", "campaigns"] as const,
  whiteLabelAccess: (userId: number | string) => [...accountKeys.all, "white-label-access", userId] as const,
  paddlePrices: (priceIds: readonly string[]) => [...accountKeys.all, "paddle-prices", ...priceIds] as const,
};
