"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, FolderTree, Inbox, LayoutDashboard, Package, Search, ShoppingBag, Settings, LogOut, Menu, SlidersHorizontal, X, Sparkles, UploadCloud, Palette, FolderOpen, Image, Activity, KeyRound, PanelRightClose, PanelRightOpen } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import { ConfirmationDialog } from "@/components/ui/ConfirmationDialog";

interface AdminNavItem {
  label: string;
  href: string;
  icon: typeof LayoutDashboard;
}

interface AdminNavGroup {
  heading: string;
  items: AdminNavItem[];
}

// Grouped by the admin's job rather than by implementation area, so a
// non-technical operator can find a section by intent ("I need to change a
// banner" lives under site content, not buried in a flat list of 15 pages).
const ADMIN_NAV_GROUPS: AdminNavGroup[] = [
  {
    heading: "شروع کار",
    items: [{ label: "داشبورد", href: "/admin", icon: LayoutDashboard }],
  },
  {
    heading: "مشتری و سفارش‌ها",
    items: [{ label: "درخواست‌های مشاوره", href: "/admin/requests", icon: Inbox }],
  },
  {
    heading: "محتوای سایت",
    items: [
      { label: "مجموعه‌ها", href: "/admin/collections", icon: FolderOpen },
      { label: "پروژه‌ها", href: "/admin/projects", icon: ClipboardList },
      { label: "دسته‌بندی‌ها", href: "/admin/categories", icon: FolderTree },
      { label: "محصولات فروشگاه", href: "/admin/products", icon: ShoppingBag },
    ],
  },
  {
    heading: "کاتالوگ پارچه",
    items: [
      { label: "پارچه‌های کاتالوگ", href: "/admin/models", icon: Package },
      { label: "هارمونی بافت و رنگ", href: "/admin/fabric-library", icon: Palette },
      { label: "بارگذاری گروهی", href: "/admin/bulk-upload", icon: UploadCloud },
    ],
  },
  {
    heading: "هوش مصنوعی و رندر",
    items: [
      { label: "فضای کاری هوش مصنوعی", href: "/admin/workspace", icon: Sparkles },
      { label: "اتصال مدل‌های AI", href: "/admin/model-connections", icon: KeyRound },
      { label: "تنظیمات پنجره و رندر", href: "/admin/window", icon: SlidersHorizontal },
    ],
  },
  {
    heading: "ابزارهای سایت",
    items: [
      { label: "تنظیمات سایت", href: "/admin/settings", icon: Settings },
      { label: "کتابخانه رسانه", href: "/admin/media", icon: Image },
      { label: "تشخیص مشکلات", href: "/admin/diagnostics", icon: Activity },
    ],
  },
];

const ADMIN_NAV_FLAT: AdminNavItem[] = ADMIN_NAV_GROUPS.flatMap((group) => group.items);

function findNavLabel(pathname: string): string | null {
  const match = ADMIN_NAV_FLAT.find((item) =>
    item.href === "/admin"
      ? pathname === "/admin"
      : pathname === item.href || pathname.startsWith(`${item.href}/`)
  );
  return match?.label ?? null;
}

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
  const [navQuery, setNavQuery] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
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
  const currentPageLabel = findNavLabel(pathname);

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
          "fixed inset-y-0 right-0 z-50 flex w-72 flex-col border-l border-border/70 bg-card/30 transition-all duration-300 lg:relative lg:translate-x-0",
          sidebarCollapsed ? "lg:w-16" : "lg:w-60",
          sidebarOpen ? "translate-x-0" : "translate-x-full lg:translate-x-0"
        )}
        aria-label="منوی مدیریت"
      >
        <div className="flex h-12 items-center justify-between border-b border-border/70 px-3 lg:px-3.5">
          <Link href="/admin" className="flex items-center gap-2">
            <span className={cn("font-display text-base font-bold text-foreground", sidebarCollapsed && "lg:hidden")}>پنل مدیریت</span>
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

        <nav className="flex-1 overflow-y-auto p-3 lg:p-2.5" aria-label="منوی اصلی ادمین">
          <div className={cn("relative mb-2.5", sidebarCollapsed && "lg:hidden")}>
            <Search className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <label htmlFor="admin-nav-search" className="sr-only">
              جستجوی بخش‌های پنل
            </label>
            <input
              id="admin-nav-search"
              type="search"
              value={navQuery}
              onChange={(e) => setNavQuery(e.target.value)}
              placeholder="جستجوی بخش‌های پنل…"
              className="h-10 w-full rounded-lg border border-secondary/60 bg-background px-3 pr-9 font-body text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground/75 focus:border-primary lg:h-9"
            />
          </div>

          {(() => {
            const query = navQuery.trim();
            const groups = ADMIN_NAV_GROUPS.map((group) => ({
              ...group,
              items: query
                ? group.items.filter((item) => item.label.includes(query))
                : group.items,
            })).filter((group) => group.items.length > 0);

            if (groups.length === 0) {
              return (
                <p className="px-3 py-4 font-body text-xs leading-6 text-muted-foreground" role="status">
                  بخشی با این نام پیدا نشد. چند حرف دیگر امتحان کنید؛ مثلاً «تنظیمات» یا «پروژه‌ها».
                </p>
              );
            }

            return (
              <div className="space-y-3.5">
                {groups.map((group) => (
                  <div key={group.heading}>
                    <p className={cn("mb-1 px-2 font-body text-[10px] font-bold tracking-wide text-muted-foreground", sidebarCollapsed && "lg:hidden")}>
                      {group.heading}
                    </p>
                    <ul className="space-y-0.5">
                      {group.items.map((item) => {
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
                              title={sidebarCollapsed ? item.label : undefined}
                              className={cn(
                                "flex min-h-11 items-center gap-2.5 rounded-lg px-2.5 py-1.5 font-body text-sm transition-colors lg:min-h-9 lg:text-xs",
                                sidebarCollapsed && "lg:justify-center",
                                active
                                  ? "bg-primary/10 text-primary font-semibold"
                                  : "text-foreground/90 hover:bg-secondary/40 hover:text-foreground"
                              )}
                            >
                              <Icon className="h-4 w-4 shrink-0" aria-hidden />
                              <span className={cn("truncate", sidebarCollapsed && "lg:hidden")}>{item.label}</span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })()}

          <div className="mt-3 border-t border-border/70 pt-3">
            <button
              type="button"
              onClick={() => setShowLogoutConfirm(true)}
              title={sidebarCollapsed ? "خروج" : undefined}
              className={cn(
                "flex min-h-11 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 font-body text-sm text-destructive transition-colors hover:bg-destructive/10 lg:min-h-9 lg:text-xs",
                sidebarCollapsed && "lg:justify-center",
              )}
            >
              <LogOut className="h-4 w-4 shrink-0" aria-hidden />
              <span className={cn(sidebarCollapsed && "lg:hidden")}>خروج</span>
            </button>
          </div>
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex-1 min-w-0">
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border/70 bg-background/90 backdrop-blur-md px-3 lg:px-4">
          <button
            type="button"
            onClick={() => setSidebarCollapsed((v) => !v)}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "باز کردن منوی کناری" : "جمع‌کردن منوی کناری"}
            title={sidebarCollapsed ? "باز کردن منوی کناری" : "جمع‌کردن منوی کناری"}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-secondary/50 lg:flex"
          >
            {sidebarCollapsed ? (
              <PanelRightOpen className="h-4 w-4" aria-hidden />
            ) : (
              <PanelRightClose className="h-4 w-4" aria-hidden />
            )}
          </button>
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
          {currentPageLabel && (
            <span className="mr-2 truncate font-display text-[13px] font-bold text-foreground lg:mr-0" aria-current="page">
              {currentPageLabel}
            </span>
          )}
          <div className="flex-1" />
          <div className="flex items-center gap-2.5">
            <span className="hidden font-body text-xs text-muted-foreground lg:block">
              {user?.fullName || user?.email}
            </span>
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 font-body text-sm text-primary" aria-hidden="true">
              {user?.fullName?.charAt(0) || "ا"}
            </div>
          </div>
        </header>

        <main key={refreshKey} className="admin-shell min-w-0 p-3 sm:p-3 lg:p-4">{children}</main>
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
