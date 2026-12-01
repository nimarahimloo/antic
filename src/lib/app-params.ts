/**
 * Local app params — optional runtime configuration for the MCP/OAuth flow.
 *
 * The project is fully self-hosted: there is no Base44/Wix app id. These
 * values are purely local defaults and can be overridden with
 * `NEXT_PUBLIC_*` env vars when a specific deployment needs them.
 *
 * SSR-safety: nothing in module scope reads `window`, `document`, or
 * `localStorage`. `appParams` is built from `process.env` only and is identical
 * on server and first client paint. Browser-only clearing is exposed as a
 * function called inside `useEffect`, never at module load.
 */

export interface AppParams {
  appId: string;
  token: string | null;
  functionsVersion: string;
  appBaseUrl: string;
}

export const appParams: AppParams = {
  appId: process.env.NEXT_PUBLIC_APP_ID || "antic-local",
  token: null,
  functionsVersion: process.env.NEXT_PUBLIC_FUNCTIONS_VERSION || "local",
  appBaseUrl: process.env.NEXT_PUBLIC_APP_BASE_URL || "",
};

/**
 * If `?clear_access_token=true`, drop legacy stored tokens. Browser-only;
 * call inside `useEffect` after mount. Never at module scope or during SSR.
 */
export function clearAccessTokenIfRequested(): void {
  if (typeof window === "undefined") return;
  try {
    const requested =
      new URLSearchParams(window.location.search).get("clear_access_token") === "true";
    if (!requested) return;
    window.localStorage.removeItem("antic_access_token");
    window.localStorage.removeItem("token");
  } catch {
    /* ignore */
  }
}
