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

export async function submitConsultationAction(
  _prev: ContactActionState | undefined,
  formData: FormData,
): Promise<ContactActionState> {
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const message = String(formData.get("message") || "").trim();
  const email = String(formData.get("email") || "").trim();

  if (!name || !phone) {
    return { error: "نام و شماره تماس الزامی است" };
  }

  if (phone.length < 8) {
    return { error: "شماره تماس معتبر نیست" };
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
