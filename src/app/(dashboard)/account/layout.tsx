"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import { User, MapPin, Settings, LogOut, ChevronRight, X, FileText } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";

const ACCOUNT_NAV = [
  { label: "داشبورد", href: "/account", icon: User },
  { label: "آدرس‌ها", href: "/account/addresses", icon: MapPin },
  { label: "درخواست‌ها", href: "/account/requests", icon: FileText },
  { label: "پروفایل", href: "/account/profile", icon: Settings },
];

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, isLoadingAuth, authChecked, logout } = useAuth();
  // Wait for auth restoration so we do not race with login navigation (same class of bug as AdminLayout).
  const isUser = Boolean(isAuthenticated && user && user.role !== "admin");
  const isAdmin = Boolean(isAuthenticated && user?.role === "admin");

  useEffect(() => {
    if (!authChecked || isLoadingAuth) return;
    // Admins have their own panel; sending them to /login would strand a
    // fully authenticated session on the auth deep link.
    if (isAdmin) {
      router.replace("/admin");
      return;
    }
    if (!isUser) {
      router.replace(`/login?returnTo=${encodeURIComponent(pathname || "/account")}`);
    }
  }, [authChecked, isLoadingAuth, isAdmin, isUser, pathname, router]);

  if (!authChecked || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!isUser) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="w-8 h-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  const handleLogout = () => {
    setSidebarOpen(false);
    void logout(true);
  };

  const sidebarContents = (isMobile: boolean) => (
    <>
      <div className="flex h-16 items-center justify-between border-b border-border/70 px-4 lg:px-6">
        <Link href="/account" className="flex items-center gap-2" onClick={() => isMobile && setSidebarOpen(false)}>
          <span className="font-display text-lg font-bold text-foreground">حساب کاربری</span>
        </Link>
        {isMobile ? (
          <SheetClose asChild>
            <button
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary/50"
              aria-label="بستن منو"
            >
              <X className="h-5 w-5" />
            </button>
          </SheetClose>
        ) : null}
      </div>

      <nav className="flex-1 overflow-y-auto p-4 lg:p-6" aria-label="منوی اصلی حساب کاربری">
        <div className="mb-6 flex items-center gap-3 p-3 rounded-xl bg-primary/10">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary text-primary-foreground">
            {user?.fullName?.charAt(0) || "ا"}
          </div>
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-foreground truncate">{user?.fullName}</p>
            <p className="font-body text-xs text-primary truncate">{user?.email}</p>
          </div>
        </div>

        <ul className="space-y-1">
          {ACCOUNT_NAV.map((item) => {
            // Dashboard is the parent of every sub-route; highlight it only
            // on the exact path or "داشبورد" would stay active everywhere.
            // Normalize a trailing slash ("/account/") before comparing.
            const currentPath =
              pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
            const active =
              item.href === "/account"
                ? currentPath === item.href
                : currentPath === item.href || currentPath.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => isMobile && setSidebarOpen(false)}
                  className={cn(
                    "flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 font-body text-sm transition-colors",
                    active
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-foreground/90 hover:bg-secondary/40 hover:text-foreground"
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>

        <div className="mt-6 border-t border-border/70 pt-6">
          <button
            type="button"
            onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2.5 font-body text-sm text-destructive transition-colors hover:bg-destructive/10"
          >
            <LogOut className="h-5 w-5" />
            خروج
          </button>
        </div>
      </nav>
    </>
  );

  return (
    <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
      <div className="flex min-h-dvh bg-background">
        <a
          href="#account-main"
          className="sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-background focus:px-4 focus:py-2 focus:text-primary focus:ring-2 focus:ring-primary"
        >
          پرش به محتوای اصلی
        </a>

        {/* Desktop sidebar remains a persistent, non-modal navigation landmark. */}
        <aside
          className="hidden lg:flex lg:relative lg:w-64 lg:flex-col lg:border-l lg:border-border/70 lg:bg-background"
          aria-label="منوی حساب کاربری"
        >
          {sidebarContents(false)}
        </aside>

        {/* On mobile, Radix Dialog supplies modal semantics, focus management, Escape handling, and focus return. */}
        <SheetContent
          overlayClassName="lg:hidden"
          aria-labelledby="account-mobile-sidebar-title"
          className="fixed inset-y-0 right-0 z-50 flex h-full w-64 flex-col border-l border-border/70 bg-card p-0 shadow-lg outline-none lg:hidden"
        >
          <h2 id="account-mobile-sidebar-title" className="sr-only">منوی حساب کاربری</h2>
          {sidebarContents(true)}
        </SheetContent>

        <div className="flex-1 lg:ml-0 min-w-0">
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border/70 bg-background/85 backdrop-blur-xl px-4 lg:px-6">
            <SheetTrigger asChild>
              <button
                type="button"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary/50 lg:hidden"
                aria-label="باز کردن منوی حساب کاربری"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </SheetTrigger>
            <div className="flex-1" />
            <div className="flex items-center gap-4">
              <span className="hidden font-body text-sm text-muted-foreground lg:block">
                {user?.fullName}
              </span>
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
                {user?.fullName?.charAt(0) || "ا"}
              </div>
            </div>
          </header>

          <main id="account-main" tabIndex={-1} className="p-4 lg:p-6">
            {children}
          </main>
        </div>
      </div>
    </Sheet>
  );
}
