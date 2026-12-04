import { AUTH_TOKEN_COOKIE_NAME, clearSession, initializeSession } from "@/lib/auth-session";
import { clearTourState } from "@/lib/tours";
import appSumoService from "@/services/appsumo";
import authService from "@/services/auth";
import type { LoginPayload, RegisterPayload } from "@/types/types";

/**
 * proxy.ts only checks that this cookie exists. It is the shared Netsach
 * `authToken` (see lib/auth-session.ts), set from `POST /login` → `data.token`.
 */
export const SESSION_COOKIE = AUTH_TOKEN_COOKIE_NAME;

/** Where a sign-in lands: the sites page, to pick a site. */
export const SIGNED_IN_HOME = "/sites";
/** Where a new account lands: adding its first site. */
export const NEW_ACCOUNT_START = "/sites/new";

/** Public legal pages: OAuth providers and Paddle review these signed out. */
export const LEGAL_PATHS = ["/privacy-policy", "/terms-of-service", "/refund-policy"] as const;

/** Routes that never need a session. */
export const PUBLIC_PATHS = [
  "/sign-in",
  "/sign-up",
  "/forgot-password",
  "/reset-password",
  "/verify",
  "/appsumo",
  ...LEGAL_PATHS,
] as const;
/**
 * Signed-in users who open these are sent into the app instead.
 * `/reset-password` is left out so someone still signed in on this browser
 * can finish a reset from the emailed link.
 */
export const GUEST_ONLY_PATHS = ["/sign-in", "/sign-up", "/forgot-password", "/appsumo"] as const;

/** Signs in and writes the `authToken` + `authUser` cookies from the login response. */
export async function signIn(payload: LoginPayload) {
  const { data } = await authService.login(payload);
  clearTourState();
  return initializeSession(data.user, data.token);
}

/** Creates the account. Register returns the same shape as login, so the user is signed in straight away. */
export async function signUp(payload: RegisterPayload) {
  const { data } = await authService.register(payload);
  return initializeSession(data.user, data.token);
}

/**
 * Redeems an AppSumo `code` (Flowcasta/Crewhir flow): trade it for the license,
 * create the account on it, then open the session. Activate answers with a
 * token like login; if it ever doesn't, this signs in with the same credentials.
 */
export async function activateAppSumo(
  code: string,
  account: { name: string; email: string; password: string },
  licenseError: string,
) {
  const oauth = await appSumoService.license({ code });
  const licenseKey = oauth.license?.license_key;
  if (!oauth.success || !licenseKey) throw new Error(licenseError);
  const activated = await appSumoService.activate({
    license_key: licenseKey,
    ...account,
    password_confirmation: account.password,
  });
  clearTourState();
  if (activated.user && activated.token) return initializeSession(activated.user, activated.token);
  if (activated.success === false) throw new Error(activated.message || licenseError);
  return signIn({ email: account.email, password: account.password });
}

/** Revokes the token on the backend (best effort), then clears the cookies. */
export async function endSession() {
  try {
    await authService.logout();
  } catch {
    // The token may already be invalid; signing out locally is what matters.
  }
  clearTourState();
  clearSession();
}

/** Simulated network wait for flows the backend does not serve yet (password reset, email codes). */
export const fakeRequest = (ms = 700) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Only same-origin paths are allowed as a post-login destination. */
export function safeNext(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
