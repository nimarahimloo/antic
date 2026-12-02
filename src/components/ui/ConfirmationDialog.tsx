"use client";

import { useEffect, useRef, useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { X } from "lucide-react";

interface ConfirmationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "destructive" | "primary" | "warning";
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

const variantStyles = {
  destructive: "border-destructive/50 bg-destructive/10 text-destructive hover:bg-destructive/20",
  primary: "border-primary/50 bg-primary/10 text-primary hover:bg-primary/20",
  warning: "border-amber/50 bg-amber/10 text-amber hover:bg-amber/20",
};

const variantLabels = {
  destructive: "تأیید حذف",
  primary: "تأیید عملیات",
  warning: "هشدار",
};

export function ConfirmationDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "تأیید",
  cancelLabel = "انصراف",
  variant = "primary",
  onConfirm,
  onCancel,
}: ConfirmationDialogProps) {
  const [isConfirming, setIsConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (open) {
      returnFocusRef.current = document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    }
  }, [open]);

  const handleConfirm = async () => {
    if (isConfirming) return;
    setIsConfirming(true);
    setConfirmError(null);
    try {
      await onConfirm();
      setConfirmError(null);
      onOpenChange(false);
    } catch {
      setConfirmError("عملیات انجام نشد. لطفاً دوباره تلاش کنید.");
    } finally {
      setIsConfirming(false);
    }
  };

  const handleCancel = () => {
    if (isConfirming) return;
    setConfirmError(null);
    onCancel?.();
    onOpenChange(false);
  };

  return (
    <AlertDialog.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !isConfirming) {
          setConfirmError(null);
          onCancel?.();
        }
        onOpenChange(nextOpen);
      }}
    >
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/60" />
        <AlertDialog.Content
          onCloseAutoFocus={(event) => {
            const returnFocus = returnFocusRef.current;
            if (returnFocus?.isConnected) {
              event.preventDefault();
              returnFocus.focus();
            }
          }}
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-secondary/60 bg-card p-6 text-foreground shadow-xl"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p aria-hidden="true" className="mb-1 font-body text-[10px] font-bold text-muted-foreground">
                {variantLabels[variant]}
              </p>
              <AlertDialog.Title className="font-display text-lg font-black text-foreground">
                {title}
              </AlertDialog.Title>
            </div>
            <button
              type="button"
              onClick={handleCancel}
              disabled={isConfirming}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-secondary/70 text-muted-foreground hover:border-primary hover:text-primary disabled:opacity-50"
              aria-label="بستن پنجرهٔ تأیید"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <AlertDialog.Description className="mt-4 font-body text-sm text-foreground">
            {description}
          </AlertDialog.Description>
          {confirmError && (
            <p className="mt-3 text-sm text-destructive" role="alert" aria-live="assertive">
              {confirmError}
            </p>
          )}

          <div className="mt-6 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleCancel}
              disabled={isConfirming}
              className="btn-ghost-gold px-4 py-2"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={isConfirming}
              aria-busy={isConfirming}
              className={`inline-flex items-center gap-2 rounded-lg border px-4 py-2 font-body text-sm font-medium ${variantStyles[variant]} disabled:cursor-wait disabled:opacity-60`}
            >
              {isConfirming ? (
                <>
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  در حال انجام...
                </>
              ) : (
                confirmLabel
              )}
            </button>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
