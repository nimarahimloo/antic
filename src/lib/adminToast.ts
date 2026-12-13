"use client";

import { toast } from "sonner";

const DURATION = 4200;

export interface AdminToastOptions {
  entity?: string;
  detail?: string;
  customMessage?: string;
  duration?: number;
}

export function adminToast(
  action: "create" | "update" | "delete" | "error" | "info" | "warning" | "success",
  entityOrOptions?: string | AdminToastOptions,
  detail?: string
) {
  let entity = "مورد";
  let name = "";
  let customMessage: string | undefined;
  let duration = DURATION;

  if (typeof entityOrOptions === "string") {
    entity = entityOrOptions;
    if (detail) name = ` «${detail}»`;
  } else if (entityOrOptions && typeof entityOrOptions === "object") {
    entity = entityOrOptions.entity || "مورد";
    if (entityOrOptions.detail) name = ` «${entityOrOptions.detail}»`;
    customMessage = entityOrOptions.customMessage;
    duration = entityOrOptions.duration || DURATION;
  }

  const label = entity || "مورد";

  if (action === "create") {
    toast.success(customMessage || `${label}${name} با موفقیت ثبت شد.`, { duration });
    return;
  }
  if (action === "update") {
    toast.success(customMessage || `${label}${name} با موفقیت به‌روزرسانی شد.`, { duration });
    return;
  }
  if (action === "delete") {
    toast.warning(customMessage || `${label}${name} حذف شد.`, { duration });
    return;
  }
  if (action === "error") {
    toast.error(customMessage || "عملیات ناموفق بود.", { duration });
    return;
  }
  if (action === "warning") {
    toast.warning(customMessage || "هشدار", { duration });
    return;
  }
  if (action === "success") {
    toast.success(customMessage || "عملیات با موفقیت انجام شد.", { duration });
    return;
  }
  if (action === "info") {
    toast.info(customMessage || entity, { duration });
    return;
  }
  toast(customMessage || entity, { duration });
}

export const adminToasts = {
  created: (entity: string, detail?: string) => adminToast("create", { entity, detail }),

  updated: (entity: string, detail?: string) => adminToast("update", { entity, detail }),

  deleted: (entity: string, detail?: string) => adminToast("delete", { entity, detail }),

  error: (message: string) => adminToast("error", { customMessage: message }),

  warning: (message: string) => adminToast("warning", { customMessage: message }),

  success: (message: string) => adminToast("success", { customMessage: message }),

  info: (message: string) => adminToast("info", { customMessage: message }),

  settingsSaved: (detail?: string) => adminToast("success", { entity: "تنظیمات", detail, customMessage: "تنظیمات با موفقیت ذخیره شد." }),

  approved: (entity: string, detail?: string) => adminToast("success", { entity, detail, customMessage: `${entity || "مورد"}${detail ? ` «${detail}»` : ""} تأیید شد.` }),

  rejected: (entity: string, detail?: string) => adminToast("warning", { entity, detail, customMessage: `${entity || "مورد"}${detail ? ` «${detail}»` : ""} رد شد.` }),

  regenerated: (entity: string, detail?: string) => adminToast("success", { entity, detail, customMessage: `${entity || "مورد"}${detail ? ` «${detail}»` : ""} مجدداً تولید شد.` }),

  uploaded: (entity: string, detail?: string) => adminToast("create", { entity, detail, customMessage: `${entity || "فایل"}${detail ? ` «${detail}»` : ""} آپلود شد.` }),

  duplicated: (entity: string, detail?: string) => adminToast("create", { entity, detail, customMessage: `${entity || "مورد"}${detail ? ` «${detail}»` : ""} کپی شد.` }),

  statusChanged: (entity: string, detail?: string, status?: string) =>
    adminToast("update", { entity, detail, customMessage: `وضعیت ${entity || "مورد"}${detail ? ` «${detail}»` : ""}${status ? ` به ${status}` : ""} تغییر کرد.` }),

  // Backward compatibility - old 3-argument style
  create: (entity: string, detail?: string) => adminToast("create", { entity, detail }),
  update: (entity: string, detail?: string) => adminToast("update", { entity, detail }),
  delete: (entity: string, detail?: string) => adminToast("delete", { entity, detail }),
  errorToast: (entity: string, detail?: string) => adminToast("error", { customMessage: detail || entity }),
};