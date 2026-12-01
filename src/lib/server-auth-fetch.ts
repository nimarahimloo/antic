import { cookies } from "next/headers";
import { AUTH_COOKIE, TOKEN_KEY } from "@/api/constants";

function resolveServerApiBase(): string {
  const internal = process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "");
  if (internal) return `${internal}/api`;
  return "http://127.0.0.1:3001/api";
}

/**
 * Authenticated server-side fetch using httpOnly session cookie (antic_token).
 * For admin/account RSC and server actions — not for public reads (use server-data).
 */
export async function serverAuthFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(AUTH_COOKIE)?.value || cookieStore.get(TOKEN_KEY)?.value;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const base = resolveServerApiBase();
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}`;

  const res = await fetch(url, {
    ...init,
    headers,
    cache: "no-store",
    credentials: "include",
  });

  if (res.status === 204) return undefined as T;

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    const message =
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `HTTP ${res.status}`;
    throw new Error(message);
  }

  return data as T;
}
