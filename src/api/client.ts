/**
 * HTTP client for the Antic backend (/api).
 * Works in both client and server components.
 *
 * NOTE: Prefer importing from @/api (modular). This file is kept for
 * backward-compatible deep imports of @/api/client.
 */

export {
  api,
  AUTH_EVENT,
  ApiError,
  isApiError,
  getAccessToken,
  setToken,
  clearToken,
  getToken,
} from "./index";

// Re-export types used by older imports
export type { Media, MediaListResponse } from "./media";
