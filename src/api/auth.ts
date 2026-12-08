import { navigateTo } from "./navigation";
import { clearToken, setToken } from "./token";
import { request } from "./core";

export const authApi = {
  /**
   * Session probe. Guest 401 is expected and must not trigger AUTH_EVENT redirects.
   * Cookie sessions still work via credentials:include on the shared request helper.
   */
  async me() {
    try {
      return await request("/auth/me", { suppressAuthEvent: true });
    } catch {
      return null;
    }
  },
  async login(identifier: string, password: string, turnstileToken?: string) {
    const body: Record<string, unknown> = { password };
    if (identifier.includes("@")) body.email = identifier;
    else body.phone = identifier;
    body.identifier = identifier;
    if (turnstileToken) body["cf-turnstile-response"] = turnstileToken;
    const res = await request("/auth/login", {
      method: "POST",
      body,
      auth: false,
    });
    return res;
  },
  async loginViaEmailPassword(email: string, password: string) {
    return this.login(email, password);
  },
  /** Social providers removed — email/password only. Kept for API compatibility. */
  loginWithProvider(_provider: string, returnTo?: string) {
    if (typeof window === "undefined") return;
    navigateTo(`/login${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`);
  },
  async register(emailOrOpts: string | Record<string, unknown>, password: string, full_name: string, turnstileToken?: string) {
    let body: Record<string, unknown>;
    if (typeof emailOrOpts === "object" && emailOrOpts !== null) {
      body = {
        email: emailOrOpts.email || undefined,
        phone: emailOrOpts.phone || undefined,
        password: emailOrOpts.password,
        full_name: emailOrOpts.full_name || emailOrOpts.fullName,
      };
    } else {
      body = { email: emailOrOpts, password, full_name };
    }
    if (turnstileToken) body["cf-turnstile-response"] = turnstileToken;
    const res = await request("/auth/register", {
      method: "POST",
      body,
      auth: false,
    });
    return res;
  },
  async verifyOtp() {
    return { access_token: null };
  },
  async resendOtp() {
    return { ok: true };
  },
  /** Request a password-reset link. The backend never reveals if the email exists. */
  async requestPasswordReset(email: string) {
    return request("/auth/forgot-password", {
      method: "POST",
      body: { email },
      auth: false,
    });
  },
  /** Redeem a single-use reset token and set the new password. */
  async resetPassword(token: string, newPassword: string) {
    return request("/auth/reset-password", {
      method: "POST",
      body: { token, newPassword },
      auth: false,
    });
  },
  setToken,
  async logout(redirectUrl?: string) {
    try {
      await request("/auth/logout", { method: "POST", suppressAuthEvent: true });
    } catch {
      // Preserve local logout and navigation when the server cannot be reached.
    } finally {
      clearToken();
    }
    if (typeof window !== "undefined" && redirectUrl) {
      navigateTo(redirectUrl);
    }
  },
  redirectToLogin(returnUrl?: string) {
    if (typeof window === "undefined") return;
    const q = returnUrl ? `?returnTo=${encodeURIComponent(returnUrl)}` : "";
    navigateTo(`/login${q}`);
  },
};
