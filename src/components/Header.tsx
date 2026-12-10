"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  X,
  LayoutDashboard,
  LogIn,
  User,
  ChevronLeft,
  Phone,
  Search,
  Sparkles,
  Images,
  LayoutGrid,
  ShoppingBag,
  Info,
  House,
  Clock3,
} from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { openAuthModal } from "@/components/auth/AuthModalHost";
import GlobalSearch from "@/components/GlobalSearch";
import { PWAInstallButton } from "@/components/PWAInstallButton";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { OptimizedImage } from "@/components/ui/image";
import {
  SITE_PHONE_DISPLAY,
  SITE_PHONE_HREF,
  SITE_EMAIL,
} from "@/lib/siteContact";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "خانه", to: "/", icon: House },
  { label: "کاتالوگ", to: "/catalog", icon: Images },
  { label: "نمونه‌های اجرا", to: "/projects", icon: LayoutGrid },
  { label: "فروشگاه", to: "/shop", icon: ShoppingBag },
  { label: "درباره ما", to: "/about", icon: Info },
  { label: "تماس", to: "/contact", icon: Phone },
];

const DEFAULT_LOGO = "/brand/mark.svg";

function isActivePath(pathname: string, to: string) {
  if (to === "/") return pathname === "/";
  return pathname === to || pathname.startsWith(`${to}/`);
}

function subscribeToScroll(onStoreChange: () => void) {
  window.addEventListener("scroll", onStoreChange, { passive: true });
  return () => window.removeEventListener("scroll", onStoreChange);
}

function getScrollSnapshot() {
  return window.scrollY > 12;
}

function getServerScrollSnapshot() {
  return false;
}

export default function Header() {
  const scrolled = useSyncExternalStore(
    subscribeToScroll,
    getScrollSnapshot,
    getServerScrollSnapshot,
  );
  const [openPathname, setOpenPathname] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const pathname = usePathname();
  const open = pathname !== null && openPathname === pathname;
  const { user, isAuthenticated, appPublicSettings } = useAuth();
  const isAdmin = Boolean(isAuthenticated && user?.role === "admin");
  const isUser = Boolean(isAuthenticated && user && user.role !== "admin");
  const logoSrc =
    appPublicSettings?.public_settings?.logo_url ||
    appPublicSettings?.public_settings?.logoUrl ||
    DEFAULT_LOGO;
  const contactSettings = appPublicSettings?.public_settings as
    | { contact?: { phone?: unknown; phone_display?: unknown } }
    | undefined;
  const rawPhone = String(contactSettings?.contact?.phone || "").replace(/[^\d+]/g, "");
  const phoneHref = rawPhone ? `tel:${rawPhone}` : SITE_PHONE_HREF;
  const phoneDisplay = String(
    contactSettings?.contact?.phone_display || SITE_PHONE_DISPLAY,
  );

  // Close transient chrome on navigation.
  useEffect(() => {
    setSearchOpen(false); // eslint-disable-line react-hooks/set-state-in-effect
  }, [pathname]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSearchOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [searchOpen]);

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-40 border-b bg-background/95 backdrop-blur-xl transition-[border-color,box-shadow] duration-300",
        scrolled
          ? "border-border/80 shadow-[0_18px_44px_-34px_rgba(0,0,0,0.95)]"
          : "border-border/45",
      )}
    >
      <div className="ds-container flex h-[var(--ds-header-h)] items-center justify-between gap-2 sm:gap-3">
        <Link
          href="/"
          className="group flex min-w-0 shrink-0 items-center gap-2.5"
          aria-label="پرده آنتیک — صفحه اصلی"
        >
          <OptimizedImage
            src={logoSrc}
            alt=""
            className="h-9 w-9 object-contain transition-transform duration-500 group-hover:scale-105 sm:h-10 sm:w-10"
            width={44}
            height={44}
            priority
          />
          <span className="flex min-w-0 flex-col leading-none">
            <span className="font-display text-[1.05rem] font-extrabold tracking-tight text-foreground sm:text-lg">
              پرده آنتیک
            </span>
            <span className="ds-latin mt-1 hidden font-body text-[9px] text-primary/90 sm:block">
              ANTIC CURTAIN
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="منوی اصلی">
          {NAV.map((item) => {
            const active = isActivePath(pathname, item.to);
            return (
              <Link
                key={item.label}
                href={item.to}
                data-active={active ? "true" : undefined}
                className="ds-nav-link"
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <div className="hidden w-56 xl:block">
            <GlobalSearch compact />
          </div>

          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("antic:assistant:open"))}
            className="ds-icon-btn hidden h-10 w-10 md:inline-flex"
            aria-label="گفتگو با دستیار آنتیک"
            aria-haspopup="dialog"
          >
            <Sparkles className="h-4 w-4" aria-hidden />
          </button>

          <button
            type="button"
            onClick={() => {
              setSearchOpen((value) => !value);
              setOpenPathname(null);
            }}
            className={cn(
              "ds-icon-btn h-10 w-10",
              searchOpen && "border-primary/60 text-primary",
              "xl:hidden",
            )}
            aria-label={searchOpen ? "بستن جستجو" : "جستجو"}
            aria-expanded={searchOpen}
            aria-controls="header-search-panel"
          >
            {searchOpen ? (
              <X className="h-4 w-4" aria-hidden />
            ) : (
              <Search className="h-4 w-4" aria-hidden />
            )}
          </button>

          {isAdmin ? (
            <Link
              href="/admin"
              className="ds-btn ds-btn--outline ds-btn--sm hidden md:inline-flex"
            >
              <LayoutDashboard className="h-4 w-4" aria-hidden />
              <span className="hidden xl:inline">پنل مدیریت</span>
              <span className="xl:hidden">پنل</span>
            </Link>
          ) : isUser ? (
            <Link
              href="/account"
              className="ds-btn ds-btn--outline ds-btn--sm hidden md:inline-flex"
            >
              <User className="h-4 w-4" aria-hidden />
              <span className="hidden xl:inline">حساب من</span>
              <span className="xl:hidden">حساب</span>
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openAuthModal("login")}
              className="ds-btn ds-btn--outline ds-btn--sm hidden md:inline-flex"
            >
              <LogIn className="h-4 w-4" aria-hidden />
              ورود
            </button>
          )}

          <a
            href={phoneHref}
            className="ds-btn ds-btn--primary ds-btn--sm hidden sm:inline-flex"
            aria-label={`تماس و مشاوره: ${phoneDisplay}`}
          >
            <Phone className="h-4 w-4" aria-hidden />
            <span className="hidden xl:inline">تماس و مشاوره</span>
            <span className="xl:hidden">تماس</span>
          </a>

          <button
            type="button"
            className={cn(
              "ds-icon-btn h-10 w-10 lg:hidden",
              open && "border-primary/60 text-primary",
            )}
            onClick={() => {
              setOpenPathname(pathname);
              setSearchOpen(false);
            }}
            aria-label="باز کردن منو"
            aria-expanded={open}
            aria-controls="mobile-nav-drawer"
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>

      {searchOpen ? (
        <>
          <button
            type="button"
            className="fixed inset-0 top-[var(--ds-header-h)] z-30 cursor-default bg-background/70 backdrop-blur-sm xl:hidden"
            onClick={() => setSearchOpen(false)}
            aria-label="بستن جستجو"
            tabIndex={-1}
          />
          <div
            id="header-search-panel"
            className="absolute inset-x-0 top-full z-40 border-b border-border/70 bg-background/95 px-0 py-4 shadow-2xl backdrop-blur-xl xl:hidden"
          >
            <div className="ds-container">
              <GlobalSearch className="w-full" />
              <p className="mt-2.5 text-center font-body text-xs text-muted-foreground">
                بین مدل‌ها، پروژه‌ها، محصولات و صفحات جستجو کنید.
              </p>
            </div>
          </div>
        </>
      ) : null}

      <Sheet
        open={open}
        onOpenChange={(nextOpen) => setOpenPathname(nextOpen ? pathname : null)}
      >
        <SheetContent
          id="mobile-nav-drawer"
          className="fixed inset-y-0 right-0 z-50 flex h-full w-[min(100vw_-_2rem,23.5rem)] flex-col gap-0 border-l border-border/70 bg-background p-0"
        >
          <SheetHeader className="border-b border-border/70 px-5 pb-5 pt-[max(1.1rem,env(safe-area-inset-top))] text-right">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setOpenPathname(null)}
                className="ds-icon-btn h-10 w-10 shrink-0"
                aria-label="بستن منو"
              >
                <X className="h-4 w-4" aria-hidden />
              </button>
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="min-w-0 text-right">
                  <SheetTitle className="font-display text-base font-extrabold text-foreground">
                    پرده آنتیک
                  </SheetTitle>
                  <SheetDescription className="ds-latin mt-1 font-body text-[9px] text-primary">
                    ANTIC CURTAIN
                  </SheetDescription>
                </div>
                <OptimizedImage
                  src={logoSrc}
                  alt=""
                  className="h-9 w-9 shrink-0 object-contain"
                  width={36}
                  height={36}
                />
              </div>
            </div>
          </SheetHeader>

          <div className="border-b border-border/60 px-5 py-3.5">
            <GlobalSearch className="w-full" />
          </div>

          <nav
            className="flex-1 overflow-y-auto overscroll-contain px-3 py-4"
            aria-label="منوی موبایل"
          >
            <ul className="flex flex-col gap-1">
              {NAV.map((item) => {
                const active = isActivePath(pathname, item.to);
                const Icon = item.icon;
                return (
                  <li key={item.label}>
                    <Link
                      href={item.to}
                      onClick={() => setOpenPathname(null)}
                      className={cn(
                        "flex min-h-[3rem] items-center justify-between gap-3 rounded-xl px-3 py-2.5 font-body text-[0.95rem] transition-colors",
                        active
                          ? "bg-primary/10 font-bold text-primary"
                          : "text-foreground/85 hover:bg-secondary/50",
                      )}
                    >
                      <span className="flex items-center gap-3">
                        <span
                          className={cn(
                            "flex h-8 w-8 items-center justify-center rounded-lg border",
                            active
                              ? "border-primary/30 bg-primary/10 text-primary"
                              : "border-border/70 bg-card/50 text-muted-foreground",
                          )}
                          aria-hidden
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        {item.label}
                      </span>
                      <ChevronLeft
                        className={cn(
                          "h-4 w-4 shrink-0 opacity-40",
                          active && "text-primary opacity-80",
                        )}
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="my-4 hairline" />

            <div className="rounded-2xl border border-border/70 bg-card/60 p-4">
              <p className="ds-eyebrow ds-eyebrow--plain text-xs">
                مشاوره و بازدید
              </p>
              <a
                href={phoneHref}
                className="mt-2 flex items-center gap-2 font-display text-base font-bold text-foreground"
                dir="ltr"
              >
                <Phone className="h-4 w-4 text-primary" aria-hidden />
                {phoneDisplay}
              </a>
              <p className="mt-2 flex items-center gap-1.5 font-body text-xs text-muted-foreground">
                <Clock3 className="h-3.5 w-3.5" aria-hidden />
                شنبه تا پنجشنبه، ۱۰ تا ۱۹
              </p>
            </div>

            <ul className="mt-4 flex flex-col gap-2">
              {isAdmin && (
                <li>
                  <Link
                    href="/admin"
                    onClick={() => setOpenPathname(null)}
                    className="ds-btn ds-btn--outline ds-btn--block"
                  >
                    <LayoutDashboard className="h-4 w-4" aria-hidden />
                    پنل مدیریت
                  </Link>
                </li>
              )}
              {isUser && (
                <li>
                  <Link
                    href="/account"
                    onClick={() => setOpenPathname(null)}
                    className="ds-btn ds-btn--outline ds-btn--block"
                  >
                    <User className="h-4 w-4" aria-hidden />
                    حساب کاربری
                  </Link>
                </li>
              )}
              {!isAuthenticated && (
                <li>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPathname(null);
                      openAuthModal("login");
                    }}
                    className="ds-btn ds-btn--outline ds-btn--block"
                  >
                    <LogIn className="h-4 w-4" aria-hidden />
                    ورود / ثبت‌نام
                  </button>
                </li>
              )}
            </ul>
          </nav>

          <div className="border-t border-border/70 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <a
              href={`mailto:${SITE_EMAIL}`}
              className="mb-3 block text-center font-body text-xs text-muted-foreground transition-colors hover:text-primary"
              dir="ltr"
            >
              {SITE_EMAIL}
            </a>
            <PWAInstallButton variant="outline" className="w-full" showLabel={true} />
          </div>
        </SheetContent>
      </Sheet>
    </header>
  );
}
