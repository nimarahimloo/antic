"use client";

import { useEffect, useState } from "react";
import { Loader2, Plus, Trash2, Star } from "lucide-react";
import { api } from "@/api";
import { adminToasts } from "@/lib/adminToast";
import { apiErrorMessage } from "@/lib/apiError";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";

const inputCls =
  "w-full rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-sm text-foreground outline-none focus:border-primary";
const labelCls = "mb-1.5 block font-body text-xs text-muted-foreground";

const empty = {
  title: "منزل",
  full_name: "",
  phone: "",
  province: "",
  city: "",
  address: "",
  postal_code: "",
  is_default: false,
};

export default function AccountAddressesPage() {
  interface Address {
    id: string;
    title?: string;
    full_name?: string;
    fullName?: string;
    phone?: string;
    province?: string;
    city?: string;
    address?: string;
    postal_code?: string;
    postalCode?: string;
    is_default?: boolean;
    isDefault?: boolean;
  }

  const [rows, setRows] = useState<Address[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState<typeof empty>(empty);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [open, setOpen] = useState(false);

  // Confirmation dialogs
  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const d = await api.account.addresses();
      setRows(Array.isArray(d) ? d : []);
    } catch (err) {
      setRows([]);
      setLoadError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    (async () => {
      await load();
    })();
  }, []);

  function startNew() {
    setEditingId(null);
    setForm(empty);
    setOpen(true);
  }

  function startEdit(a: Address) {
    setEditingId(String(a.id));
    setForm({
      title: String(a.title || ""),
      full_name: String(a.full_name || a.fullName || ""),
      phone: String(a.phone || ""),
      province: String(a.province || ""),
      city: String(a.city || ""),
      address: String(a.address || ""),
      postal_code: String(a.postal_code || a.postalCode || ""),
      is_default: Boolean(a.is_default || a.isDefault),
    });
    setOpen(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        await api.account.updateAddress(editingId, form);
        adminToasts.updated("آدرس", form.title);
      } else {
        await api.account.createAddress(form);
        adminToasts.created("آدرس", form.title);
      }
      setOpen(false);
      await load();
    } catch (err) {
      adminToasts.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string) {
    const address = rows.find((a) => String(a.id) === id);
    const label = address ? String(address.title || "این آدرس") : "این آدرس";

    const confirmed = await confirm({
      title: "حذف آدرس",
      description: `آیا مطمئن هستید که می‌خواهید «${label}» حذف شود؟ این عمل بازگشت‌پذیر نیست.`,
      confirmLabel: "حذف",
      cancelLabel: "انصراف",
      variant: "destructive",
    });
    if (!confirmed) return;

    try {
      await api.account.deleteAddress(id);
      adminToasts.deleted("آدرس", label);
      await load();
    } catch (err) {
      adminToasts.error(apiErrorMessage(err));
    }
  }

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-black text-foreground">آدرس‌های من</h1>
          <p className="mt-1 font-body text-xs text-muted-foreground">برای تسویه سریع‌تر در خرید</p>
        </div>
        <button type="button" onClick={startNew} className="btn-gold">
          <Plus className="h-4 w-4" /> آدرس جدید
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-2xl border border-destructive/30 bg-card px-4 py-10 text-center">
          <p className="text-sm text-destructive">بارگذاری آدرس‌ها ناموفق بود: {loadError}</p>
          <button type="button" onClick={() => void load()} className="btn-ghost-gold mt-4">
            تلاش دوباره
          </button>
        </div>
      ) : rows.length === 0 && !open ? (
        <p className="rounded-2xl border border-secondary/60 bg-card px-4 py-16 text-center text-sm text-muted-foreground">
          هنوز آدرسی ثبت نکرده‌اید.
        </p>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rows.map((a) => (
            <div key={String(a.id)} className="rounded-2xl border border-secondary/60 bg-card p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-body text-xs font-bold text-foreground flex items-center gap-1">
                    {String(a.title || "آدرس")}
                    {(a.is_default || a.isDefault) && <Star className="h-3 w-3 text-primary fill-primary" />}
                  </p>
                  <p className="mt-1 font-body text-[11px] text-muted-foreground leading-6">
                    {[String(a.province || ""), String(a.city || "")].filter(Boolean).join(" · ")}
                    <br />
                    {String(a.address || "")}
                    {a.phone ? (
                      <>
                        <br />
                        <span dir="ltr">{String(a.phone)}</span>
                      </>
                    ) : null}
                  </p>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => startEdit(a)}
                    className="rounded-lg border border-secondary/70 px-2 py-1 text-[11px] text-muted-foreground hover:text-primary"
                  >
                    ویرایش
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(String(a.id))}
                    aria-label="حذف آدرس"
                    className="rounded-lg border border-secondary/70 p-1.5 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {open && (
        <form onSubmit={submit} className="mt-6 rounded-2xl border border-secondary/60 bg-card p-5 space-y-3 max-w-xl">
          <h2 className="font-display text-sm font-black">{editingId ? "ویرایش آدرس" : "آدرس جدید"}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="address-title" className={labelCls}>عنوان</label>
              <input id="address-title" className={inputCls} value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="منزل / محل کار" />
            </div>
            <div>
              <label htmlFor="address-recipient" className={labelCls}>گیرنده</label>
              <input id="address-recipient" className={inputCls} value={form.full_name} onChange={(e) => setForm((f) => ({ ...f, full_name: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="address-phone" className={labelCls}>موبایل</label>
              <input id="address-phone" className={inputCls} dir="ltr" value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="address-postal-code" className={labelCls}>کد پستی</label>
              <input id="address-postal-code" className={inputCls} dir="ltr" value={form.postal_code} onChange={(e) => setForm((f) => ({ ...f, postal_code: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="address-province" className={labelCls}>استان</label>
              <input id="address-province" className={inputCls} value={form.province} onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))} />
            </div>
            <div>
              <label htmlFor="address-city" className={labelCls}>شهر</label>
              <input id="address-city" className={inputCls} value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="address-full" className={labelCls}>آدرس کامل</label>
              <textarea id="address-full" className={`${inputCls} resize-none`} rows={3} value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} required />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={form.is_default} onChange={(e) => setForm((f) => ({ ...f, is_default: e.target.checked }))} style={{ accentColor: "hsl(var(--primary))" }} />
            آدرس پیش‌فرض
          </label>
          <div className="flex gap-2">
            <button type="submit" disabled={saving} className="btn-gold">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              ذخیره
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-ghost-gold">
              انصراف
            </button>
          </div>
        </form>
      )}

      {dialogState.open && dialogState.options && (
        <ConfirmationDialog
          open={dialogState.open}
          onOpenChange={handleCancel}
          title={dialogState.options.title}
          description={dialogState.options.description}
          confirmLabel={dialogState.options.confirmLabel}
          cancelLabel={dialogState.options.cancelLabel}
          variant={dialogState.options.variant}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </div>
  );
}
