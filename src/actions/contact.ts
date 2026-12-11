"use server";

/**
 * Public contact / consultation request.
 * Posts to backend entity ConsultationRequest (public create).
 */

export type ContactActionState = {
  ok?: boolean;
  error?: string;
  /** Per-field validation messages keyed by form field name. */
  fieldErrors?: Partial<Record<"name" | "phone", string>>;
};

/** Count ASCII digits after normalizing Persian/Arabic-Indic digits. */
function digitCount(value: string): number {
  const normalized = value
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  return normalized.replace(/\D/g, "").length;
}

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

  const fieldErrors: NonNullable<ContactActionState["fieldErrors"]> = {};
  if (!name) fieldErrors.name = "نام و نام خانوادگی را وارد کنید";
  if (!phone) {
    fieldErrors.phone = "شماره تماس را وارد کنید";
  } else if (digitCount(phone) < 8) {
    fieldErrors.phone = "شماره تماس باید دست‌کم ۸ رقم باشد";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { error: "برای ثبت درخواست، موارد مشخص‌شده را کامل کنید.", fieldErrors };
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
      console.warn("[actions/contact] request failed", res.status);
      return { error: "ثبت درخواست انجام نشد. دوباره تلاش کنید یا با ما تماس بگیرید." };
    }

    return { ok: true };
  } catch (error) {
    console.warn("[actions/contact] submit failed", error);
    return { error: "ارتباط برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید." };
  }
}