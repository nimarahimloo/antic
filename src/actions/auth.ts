"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AUTH_COOKIE, TOKEN_KEY } from "@/api/constants";
import { ApiError } from "@/api/types";

/** Absolute backend origin for server-side fetches (relative /api fails in Node). */
function resolveServerApiBase(): string {
  const internal = process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "");
  if (internal) return `${internal}/api`;
  return "http://127.0.0.1:3001/api";
}

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  maxAge: 60 * 60 * 24 * 7,
  path: "/",
};

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(AUTH_COOKIE)?.value || cookieStore.get(TOKEN_KEY)?.value;

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const baseUrl = resolveServerApiBase();
  const url = `${baseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  let res: Response;
  try {
    res = await fetch(url, {
      method: options.method ?? "GET",
      headers,
      body: options.body,
      credentials: "include",
      cache: "no-store",
    });
  } catch (error) {
    console.warn(`[actions/auth] fetch failed for ${path}:`, error);
    return undefined as T;
  }

  if (res.status === 204) return undefined as T;

  let data: unknown = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }

  if (!res.ok) {
    if (res.status === 401) {
      cookieStore.delete(AUTH_COOKIE);
      cookieStore.delete(TOKEN_KEY);
    }

    let message: string;
    if (
      data &&
      typeof data === "object" &&
      "error" in data &&
      typeof (data as Record<string, unknown>).error === "string"
    ) {
      message = (data as Record<string, unknown>).error as string;
    } else {
      message = `HTTP ${res.status}`;
    }

    throw new ApiError(message, {
      status: res.status,
      data,
      requestId: (data as Record<string, unknown>)?.requestId as string | undefined,
    });
  }

  return data as T;
}

async function setSessionCookie(token: string) {
  const cookieStore = await cookies();
  cookieStore.set(AUTH_COOKIE, token, COOKIE_OPTS);
  // Drop legacy localStorage-era cookie if present
  cookieStore.delete(TOKEN_KEY);
}

async function clearSessionCookies() {
  const cookieStore = await cookies();
  cookieStore.delete(AUTH_COOKIE);
  cookieStore.delete(TOKEN_KEY);
}

export async function loginAction(
  prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const identifier = formData.get("identifier") as string;
  const password = formData.get("password") as string;

  if (!identifier || !password) {
    return { error: "ایمیل/شماره موبایل و رمز عبور الزامی است" };
  }

  try {
    const body: Record<string, unknown> = { password, identifier };
    if (identifier.includes("@")) body.email = identifier;
    else body.phone = identifier;

    const res = await request<{ user: unknown; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (res?.token) {
      await setSessionCookie(res.token);
    }

    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: "خطای ناشناخته در ورود" };
  }
}

export async function registerAction(
  prevState: { error?: string } | undefined,
  formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
  const email = formData.get("email") as string;
  const phone = formData.get("phone") as string;
  const password = formData.get("password") as string;
  const fullName = formData.get("fullName") as string;

  if ((!email && !phone) || !password) {
    return { error: "ایمیل یا شماره موبایل و رمز عبور الزامی است" };
  }

  try {
    const body: Record<string, unknown> = { password };
    if (email) body.email = email;
    if (phone) body.phone = phone;
    if (fullName) body.full_name = fullName;

    const res = await request<{ user: unknown; token: string }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(body),
    });

    if (res?.token) {
      await setSessionCookie(res.token);
    }

    return { success: true };
  } catch (error) {
    if (error instanceof ApiError) {
      return { error: error.message };
    }
    return { error: "خطای ناشناخته در ثبت‌نام" };
  }
}

export async function logoutAction() {
  try {
    await request("/auth/logout", { method: "POST" });
  } catch {
    // ignore server logout errors
  }
  await clearSessionCookies();
  redirect("/");
}

export async function getSession() {
  const cookieStore = await cookies();
  const token =
    cookieStore.get(AUTH_COOKIE)?.value || cookieStore.get(TOKEN_KEY)?.value;

  if (!token) return null;

  try {
    return await request<{
      id: string;
      email: string | null;
      full_name: string;
      role: string;
    }>("/auth/me");
  } catch {
    await clearSessionCookies();
    return null;
  }
}

export async function refreshSession() {
  return getSession();
}
