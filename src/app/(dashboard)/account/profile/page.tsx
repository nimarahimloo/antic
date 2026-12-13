"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { api } from "@/api";
import { adminToasts } from "@/lib/adminToast";
import { apiErrorMessage } from "@/lib/apiError";
import { useConfirmation } from "@/hooks/useConfirmation";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";
import { Label } from "@/components/design-system/label";
import { Button } from "@/components/ui/button";
import {
  FieldError,
  FieldErrorSummary,
  describedBy,
  useFocusSignal,
} from "@/components/ui/field-error";
import { isValidIranMobile, normalizeIranMobile } from "@/lib/phone";

const inputCls =
  "min-h-11 w-full rounded-xl border border-secondary bg-background px-4 py-2.5 font-body text-base text-foreground outline-none focus:border-primary sm:text-sm";

export default function AccountProfilePage() {
  const { user, authChecked, initializeAuth } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || "");
  const [phone, setPhone] = useState(user?.phone || "");
  const [email, setEmail] = useState(user?.email || "");
  const [saving, setSaving] = useState(false);

  // AuthContext may resolve after first render; sync the form once per user id
  // so blank initial state can never overwrite saved profile data on save.
  const syncedUserIdRef = useRef<string | null>(null);
  useEffect(() => {
    if (user && syncedUserIdRef.current !== user.id) {
      syncedUserIdRef.current = user.id;
      setFullName(user.fullName || "");
      setPhone(user.phone || "");
      setEmail(user.email || "");
    }
  }, [user]);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [pwdSaving, setPwdSaving] = useState(false);

  // Client-side field errors with a focusable summary per form. Server
  // failures keep the existing toast feedback.
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const profileSummaryRef = useRef<HTMLDivElement>(null);
  const passwordSummaryRef = useRef<HTMLDivElement>(null);
  const [profileErrorNonce, setProfileErrorNonce] = useState(0);
  const [passwordErrorNonce, setPasswordErrorNonce] = useState(0);
  useFocusSignal(profileSummaryRef, profileErrorNonce);
  useFocusSignal(passwordSummaryRef, passwordErrorNonce);

  const { confirm, dialogState, handleConfirm, handleCancel } = useConfirmation();

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!fullName.trim()) errs.fullName = "نام و نام خانوادگی را وارد کنید";
    if (!email.trim()) {
      errs.email = "ایمیل را وارد کنید";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errs.email = "آدرس ایمیل معتبر نیست؛ مثلاً name@example.com";
    }
    // Mirror the backend rule (normalized 09xxxxxxxxx) so an invalid number
    // is caught here instead of after a failed request.
    if (phone.trim() && !isValidIranMobile(phone)) {
      errs.phone = "شماره موبایل باید ۱۱ رقم و با ۰۹ شروع شود؛ مثلاً ۰۹۱۲۳۴۵۶۷۸۹";
    }
    if (Object.keys(errs).length > 0) {
      setProfileErrors(errs);
      setProfileErrorNonce((n) => n + 1);
      return;
    }
    setProfileErrors({});
    const profileDirty =
      fullName !== (user?.fullName || "") ||
      phone !== (user?.phone || "") ||
      email !== (user?.email || "");
    if (!profileDirty) {
      adminToasts.info("تغییری در اطلاعات پروفایل ایجاد نشده است.");
      return;
    }
    const confirmed = await confirm({
      title: "ذخیره پروفایل",
      description: "آیا می‌خواهید تغییرات اطلاعات شخصی ذخیره شود؟",
      confirmLabel: "ذخیره تغییرات پروفایل",
      cancelLabel: "انصراف",
      variant: "primary",
    });
    if (!confirmed) return;

    setSaving(true);
    try {
      // Always send the normalized value: "" clears the stored number on
      // the backend, while omitting the key would silently keep it.
      const normalizedPhone = normalizeIranMobile(phone);
      await api.account.updateProfile({
        full_name: fullName.trim(),
        phone: normalizedPhone,
        email: email.trim(),
      });
      // Reflect exactly what was stored (e.g. Latin digits) in the form.
      setPhone(normalizedPhone);
      await initializeAuth();
      adminToasts.updated("پروفایل");
    } catch (err) {
      adminToasts.error(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!currentPassword) errs.currentPassword = "رمز فعلی را وارد کنید";
    if (newPassword.length < 6) errs.newPassword = "رمز جدید باید حداقل ۶ کاراکتر باشد";
    if (newPasswordConfirm !== newPassword) {
      errs.newPasswordConfirm = "تکرار رمز جدید با رمز واردشده یکسان نیست";
    }
    if (Object.keys(errs).length > 0) {
      setPasswordErrors(errs);
      setPasswordErrorNonce((n) => n + 1);
      return;
    }
    setPasswordErrors({});
    const confirmed = await confirm({
      title: "تغییر رمز عبور",
      description: "آیا می‌خواهید رمز عبور خود را تغییر دهید؟ پس از تغییر، یک ایمیل اطلاع‌رسانی برای شما ارسال می‌شود.",
      confirmLabel: "تغییر رمز عبور",
      cancelLabel: "انصراف",
      variant: "warning",
    });
    if (!confirmed) return;

    setPwdSaving(true);
    try {
      await api.account.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      });
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      adminToasts.updated("رمز عبور");
    } catch (err) {
      adminToasts.error(apiErrorMessage(err));
    } finally {
      setPwdSaving(false);
    }
  }

  // Do not render editable fields until auth has resolved and the user is
  // loaded — otherwise a save could submit blank values over saved data.
  if (!authChecked || !user) {
    return (
      <div className="space-y-8" aria-busy="true">
        <div>
          <h1 className="font-display text-xl font-black text-foreground">پروفایل و امنیت</h1>
          <p className="mt-1 font-body text-xs text-muted-foreground" role="status">
            در حال بارگذاری اطلاعات پروفایل…
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-xl font-black text-foreground">پروفایل و امنیت</h1>
        <p className="mt-1 font-body text-xs text-muted-foreground">ویرایش اطلاعات تماس و رمز عبور</p>
      </div>

      <form onSubmit={saveProfile} noValidate className="rounded-2xl border border-secondary/60 bg-card p-5 space-y-4 max-w-lg">
        <fieldset disabled={saving} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <h2 className="font-display text-sm font-black">اطلاعات شخصی</h2>
        <FieldErrorSummary
          ref={profileSummaryRef}
          items={[
            profileErrors.fullName
              ? { fieldId: "profile-full-name", message: `نام و نام خانوادگی: ${profileErrors.fullName}` }
              : null,
            profileErrors.email
              ? { fieldId: "profile-email", message: `ایمیل: ${profileErrors.email}` }
              : null,
            profileErrors.phone
              ? { fieldId: "profile-phone", message: `موبایل: ${profileErrors.phone}` }
              : null,
          ].filter((item): item is { fieldId: string; message: string } => Boolean(item))}
        />
        <div>
          <Label htmlFor="profile-full-name">نام و نام خانوادگی</Label>
          <input
            id="profile-full-name"
            name="fullName"
            type="text"
            autoComplete="name"
            className={inputCls}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            aria-invalid={profileErrors.fullName ? true : undefined}
            aria-describedby={describedBy(profileErrors.fullName ? "profile-full-name-error" : undefined)}
          />
          {profileErrors.fullName ? (
            <FieldError id="profile-full-name-error">{profileErrors.fullName}</FieldError>
          ) : null}
        </div>
        <div>
          <Label htmlFor="profile-phone">موبایل</Label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            className={inputCls}
            dir="ltr"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="09xxxxxxxxx"
            aria-invalid={profileErrors.phone ? true : undefined}
            aria-describedby={describedBy(profileErrors.phone ? "profile-phone-error" : undefined)}
          />
          {profileErrors.phone ? (
            <FieldError id="profile-phone-error">{profileErrors.phone}</FieldError>
          ) : null}
        </div>
        <div>
          <Label htmlFor="profile-email">ایمیل</Label>
          <input
            id="profile-email"
            name="email"
            type="email"
            autoComplete="email"
            className={inputCls}
            dir="ltr"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={profileErrors.email ? true : undefined}
            aria-describedby={describedBy(profileErrors.email ? "profile-email-error" : undefined)}
          />
          {profileErrors.email ? (
            <FieldError id="profile-email-error">{profileErrors.email}</FieldError>
          ) : null}
        </div>
        <Button
          type="submit"
          disabled={saving}
          className="w-full btn-gold"
        >
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          ذخیره پروفایل
        </Button>
        </fieldset>
      </form>

      <form onSubmit={savePassword} noValidate className="rounded-2xl border border-secondary/60 bg-card p-5 space-y-4 max-w-lg">
        <fieldset disabled={pwdSaving} className="m-0 min-w-0 space-y-4 border-0 p-0">
        <h2 className="font-display text-sm font-black">تغییر رمز عبور</h2>
        <FieldErrorSummary
          ref={passwordSummaryRef}
          items={[
            passwordErrors.currentPassword
              ? { fieldId: "profile-current-password", message: `رمز فعلی: ${passwordErrors.currentPassword}` }
              : null,
            passwordErrors.newPassword
              ? { fieldId: "profile-new-password", message: `رمز جدید: ${passwordErrors.newPassword}` }
              : null,
            passwordErrors.newPasswordConfirm
              ? {
                  fieldId: "profile-new-password-confirm",
                  message: `تکرار رمز جدید: ${passwordErrors.newPasswordConfirm}`,
                }
              : null,
          ].filter((item): item is { fieldId: string; message: string } => Boolean(item))}
        />
        <div>
          <Label htmlFor="profile-current-password">رمز فعلی</Label>
          <input
            id="profile-current-password"
            name="currentPassword"
            autoComplete="current-password"
            className={inputCls}
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            aria-invalid={passwordErrors.currentPassword ? true : undefined}
            aria-describedby={describedBy(
              passwordErrors.currentPassword ? "profile-current-password-error" : undefined,
            )}
          />
          {passwordErrors.currentPassword ? (
            <FieldError id="profile-current-password-error">{passwordErrors.currentPassword}</FieldError>
          ) : null}
        </div>
        <div>
          <Label htmlFor="profile-new-password">رمز جدید (حداقل ۶ کاراکتر)</Label>
          <input
            id="profile-new-password"
            name="newPassword"
            autoComplete="new-password"
            className={inputCls}
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={6}
            required
            aria-invalid={passwordErrors.newPassword ? true : undefined}
            aria-describedby={describedBy(
              passwordErrors.newPassword ? "profile-new-password-error" : undefined,
            )}
          />
          {passwordErrors.newPassword ? (
            <FieldError id="profile-new-password-error">{passwordErrors.newPassword}</FieldError>
          ) : null}
        </div>
        <div>
          <Label htmlFor="profile-new-password-confirm">تکرار رمز جدید</Label>
          <input
            id="profile-new-password-confirm"
            name="newPasswordConfirm"
            autoComplete="new-password"
            className={inputCls}
            type="password"
            value={newPasswordConfirm}
            onChange={(e) => setNewPasswordConfirm(e.target.value)}
            required
            aria-invalid={passwordErrors.newPasswordConfirm ? true : undefined}
            aria-describedby={describedBy(
              passwordErrors.newPasswordConfirm ? "profile-new-password-confirm-error" : undefined,
            )}
          />
          {passwordErrors.newPasswordConfirm ? (
            <FieldError id="profile-new-password-confirm-error">
              {passwordErrors.newPasswordConfirm}
            </FieldError>
          ) : null}
        </div>
        <Button
          type="submit"
          disabled={pwdSaving}
          className="w-full btn-gold"
        >
          {pwdSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          به‌روزرسانی رمز
        </Button>
        </fieldset>
      </form>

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
