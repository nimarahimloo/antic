"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, Package, ShoppingBag, FileText, Settings, LogOut, Menu, X, Sparkles, UploadCloud, Palette, FolderOpen, Image, Activity, KeyRound } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";

const ADMIN_NAV = [
  { label: "داشبورد", href: "/admin", icon: LayoutDashboard },
  { label: "فضای کاری هوش مصنوعی", href: "/admin/workspace", icon: Sparkles },
  { label: "اتصال مدل‌های AI", href: "/admin/model-connections", icon: KeyRound },
  { label: "درخواست‌ها", href: "/admin/requests", icon: FileText },
  { label: "مجموعه‌ها", href: "/admin/collections", icon: FolderOpen },
  { label: "پارچه‌های کاتالوگ", href: "/admin/models", icon: Package },
  { label: "پروژه‌ها", href: "/admin/projects", icon: FileText },
  { label: "دسته‌بندی‌ها", href: "/admin/categories", icon: Package },
  { label: "هارمونی بافت و رنگ", href: "/admin/fabric-library", icon: Palette },
  { label: "محصولات", href: "/admin/products", icon: ShoppingBag },
  { label: "بارگذاری گروهی", href: "/admin/bulk-upload", icon: UploadCloud },
  { label: "تنظیمات پنجره", href: "/admin/window", icon: Settings },
  { label: "تنظیمات", href: "/admin/settings", icon: Settings },
  { label: "کتابخانه رسانه", href: "/admin/media", icon: Image },
  { label: "تشخیص مشکلات", href: "/admin/diagnostics", icon: Activity },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [sidebarState, setSidebarState] = useState(() => ({ pathname, open: false }));
  const sidebarOpen = sidebarState.pathname === pathname && sidebarState.open;
  const [refreshKey, setRefreshKey] = useState(0);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const router = useRouter();
  const {
    user,
    isAuthenticated,
    isLoadingAuth,
    authChecked,
    logout,
    showLoginModal,
  } = useAuth();
  const isAdmin = Boolean(isAuthenticated && user?.role === "admin");

  // Do not redirect while AuthProvider is still restoring the persisted session,
  // or while the login modal is open (user is re-authenticating after token expiry).
  useEffect(() => {
    if (!authChecked || isLoadingAuth) return;
    if (showLoginModal) return;
    if (!isAdmin) {
      const returnTo = pathname || "/admin";
      router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
    }
  }, [authChecked, isLoadingAuth, isAdmin, showLoginModal, pathname, router]);

  // Re-login after token expiry is handled by the global AuthModalHost
  // (single AuthModal). Remount children when it closes as an authenticated
  // admin so pages refetch with the fresh token.
  const prevShowLoginModalRef = useRef(false);
  useEffect(() => {
    const wasOpen = prevShowLoginModalRef.current;
    prevShowLoginModalRef.current = showLoginModal;
    if (wasOpen && !showLoginModal && isAdmin) setRefreshKey((k) => k + 1);
  }, [showLoginModal, isAdmin]);

  if (!authChecked || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background" role="status" aria-busy="true">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <p className="font-body text-sm text-muted-foreground">در حال بررسی ورود…</p>
        </div>
      </div>
    );
  }

  // Redirect is handled exclusively in the useEffect above.
  // Performing router.replace during render caused a race after successful
  // admin login (state update vs. navigation). Keep a non-redirecting fallback.
  if (!isAdmin && !showLoginModal) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background" role="status" aria-busy="true">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-primary/30 border-t-primary rounded-full animate-spin motion-reduce:animate-none" aria-hidden="true" />
          <p className="font-body text-sm text-muted-foreground">در حال هدایت...</p>
        </div>
      </div>
    );
  }

  const handleLogout = () => {
    void logout(true);
  };

  return (
    <div className="flex min-h-dvh bg-background overflow-x-hidden">
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/60 lg:hidden backdrop-blur-sm"
          onClick={() => setSidebarState({ pathname, open: false })}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        id="admin-sidebar"
        className={cn(
          "fixed inset-y-0 right-0 z-50 w-72 flex flex-col border-l border-border/70 bg-card/30 transition-transform duration-300 lg:relative lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
        )}
        aria-label="منوی مدیریت"
      >
        <div className="flex h-16 items-center justify-between border-b border-border/70 px-4 lg:px-6">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="font-display text-lg font-bold text-foreground">پنل مدیریت</span>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarState({ pathname, open: false })}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-secondary/50 lg:hidden"
            aria-label="بستن منو"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto p-4 lg:p-6" aria-label="منوی اصلی ادمین">
          <ul className="space-y-1">
            {ADMIN_NAV.map((item) => {
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setSidebarState({ pathname, open: false })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 rounded-xl px-3 py-3 font-body text-sm transition-colors",
                      active
                        ? "bg-primary/10 text-primary font-semibold"
                        : "text-foreground/90 hover:bg-secondary/40 hover:text-foreground"
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-border/70 pt-6">
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 font-body text-sm text-destructive transition-colors hover:bg-destructive/10"
            >
              <LogOut className="h-5 w-5" aria-hidden />
              خروج
            </button>
          </div>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-background/90 backdrop-blur-md px-4 lg:px-6">
          <button
            type="button"
            onClick={() => setSidebarState({ pathname, open: true })}
            className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary/50 lg:hidden"
            aria-label="باز کردن منوی مدیریت"
            aria-expanded={sidebarOpen}
            aria-controls="admin-sidebar"
          >
                <Menu className="h-5 w-5" aria-hidden />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-4">
            <span className="hidden font-body text-sm text-muted-foreground lg:block">
              {user?.fullName || user?.email}
            </span>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary" aria-hidden="true">
              {user?.fullName?.charAt(0) || "ا"}
            </div>
          </div>
        </header>

        <main key={refreshKey} className="admin-shell min-w-0 p-3 sm:p-4 lg:p-6">{children}</main>
      </div>

      {/* Re-login modal is rendered globally by AuthModalHost (AuthModal). */}
      <ConfirmationDialog
        open={showLogoutConfirm}
        onOpenChange={(nextOpen) => setShowLogoutConfirm(nextOpen)}
        title="خروج از حساب"
        description="آیا می‌خواهید از پنل مدیریت خارج شوید؟"
        confirmLabel="خروج"
        cancelLabel="انصراف"
        variant="destructive"
        onConfirm={() => {
          handleLogout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </div>
  );
}
