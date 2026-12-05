"use server";

/**
 * Public contact / consultation request.
 * Posts to backend entity ConsultationRequest (public create).
 */

export type ContactActionState = {
  ok?: boolean;
  error?: string;
};

function resolveServerApiBase(): string {
  const internal = process.env.BACKEND_INTERNAL_URL?.replace(/\/+$/, "");
  if (internal) return `${internal}/api`;
  return "http://127.0.0.1:3001/api";
}

async function verifyTurnstile(token: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) {
    console.warn("[Turnstile] Secret key not configured");
    return false;
  }
  if (!token) return false;

  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }),
      cache: "no-store",
    });
    const data = await res.json();
    return data.success === true;
  } catch (e) {
    console.warn("[Turnstile] Verification request failed", e);
    return false;
  }
}

export async function submitConsultationAction(
  _prev: ContactActionState | undefined,
  formData: FormData,
): Promise<ContactActionState> {
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const message = String(formData.get("message") || "").trim();
  const email = String(formData.get("email") || "").trim();
  const turnstileToken = String(formData.get("cf-turnstile-response") || "").trim();

  if (!name || !phone) {
    return { error: "نام و شماره تماس الزامی است" };
  }

  if (phone.length < 8) {
    return { error: "شماره تماس معتبر نیست" };
  }

  // Verify Turnstile token
  const turnstileOk = await verifyTurnstile(turnstileToken);
  if (!turnstileOk) {
    return { error: "اعتبارسنجی امنیتی ناموفق بود. لطفاً دوباره تلاش کنید." };
  }

  try {
    const res = await fetch(`${resolveServerApiBase()}/entities/ConsultationRequest`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        phone,
        message: message || undefined,
        email: email || undefined,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      let msg = `خطا در ثبت درخواست (HTTP ${res.status})`;
      try {
        const data = await res.json();
        if (data && typeof data.error === "string") msg = data.error;
      } catch {
        /* ignore */
      }
      return { error: msg };
    }

    return { ok: true };
  } catch (error) {
    console.warn("[actions/contact] submit failed", error);
    return { error: "ارتباط با سرور برقرار نشد. لطفاً دوباره تلاش کنید." };
  }
}