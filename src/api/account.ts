import { request } from "./core";

/**
 * Account API contract — mirrors `backend/src/routes/account.ts`.
 * Serialized rows use both snake_case aliases (`created_date`,
 * `space_type`, `full_name`) and camelCase originals (`createdAt`, …);
 * consumers should prefer the snake_case field and fall back to camelCase.
 */
export interface AccountUser {
  id: string;
  email: string | null;
  fullName?: string;
  full_name?: string | null;
  phone?: string | null;
  role?: string;
  created_date?: string;
  createdAt?: string;
}

export interface AccountRequest {
  id: string;
  /** `name` is emitted by the serializer as an alias of `full_name`. */
  name?: string;
  full_name?: string;
  fullName?: string;
  status?: string;
  space_type?: string;
  spaceType?: string;
  message?: string | null;
  created_date?: string;
  createdAt?: string;
}

export interface AccountOverview {
  user: AccountUser;
  stats: {
    addresses: number;
    requests: number;
  };
  recentRequests: AccountRequest[];
}

export interface AccountAddress {
  id: string;
  title?: string | null;
  full_name?: string | null;
  fullName?: string | null;
  phone?: string | null;
  province?: string | null;
  city?: string | null;
  address?: string;
  postal_code?: string | null;
  postalCode?: string | null;
  is_default?: boolean;
  isDefault?: boolean;
}

export interface AccountAddressInput {
  title?: string;
  full_name?: string;
  phone?: string;
  province?: string;
  city?: string;
  address: string;
  postal_code?: string;
  is_default?: boolean;
}

export interface AccountProfileInput {
  full_name?: string;
  /** Send "" to clear the stored number; omit the key to leave it unchanged. */
  phone?: string;
  email?: string;
}

export const accountApi = {
  overview(): Promise<AccountOverview> {
    return request<AccountOverview>("/account/overview");
  },
  updateProfile(body: AccountProfileInput) {
    return request("/account/profile", { method: "PATCH", body });
  },
  changePassword(body: { current_password: string; new_password: string }) {
    return request("/account/password", { method: "POST", body });
  },
  addresses(): Promise<AccountAddress[]> {
    return request<AccountAddress[]>("/account/addresses");
  },
  createAddress(body: AccountAddressInput) {
    return request("/account/addresses", { method: "POST", body });
  },
  updateAddress(id: string, body: Partial<AccountAddressInput>) {
    return request(`/account/addresses/${id}`, { method: "PUT", body });
  },
  deleteAddress(id: string) {
    return request(`/account/addresses/${id}`, { method: "DELETE" });
  },
  requests(): Promise<AccountRequest[]> {
    return request<AccountRequest[]>("/account/requests");
  },
};
