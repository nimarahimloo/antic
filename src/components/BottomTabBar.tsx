"use client";

import { Home, Images, LayoutGrid, ShoppingBag, Phone, Sparkles } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/", label: "خانه", icon: Home },
  { to: "/catalog", label: "کاتالوگ", icon: Images },
  { to: "/projects", label: "اجراها", icon: LayoutGrid },
  { to: "/shop", label: "فروشگاه", icon: ShoppingBag },
  { to: "/contact", label: "تماس", icon: Phone },
];

export const ASSISTANT_OPEN_EVENT = "antic:assistant:open";

export default function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border/75 bg-background/95 backdrop-blur-xl md:hidden"
      dir="rtl"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری اصلی موبایل"
    >
      <div className="mx-auto flex min-h-[4.35rem] max-w-lg items-stretch px-1">
        {TABS.slice(0, 3).map((tab) => (
          <TabLink key={tab.to} tab={tab} pathname={pathname} />
        ))}

        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(ASSISTANT_OPEN_EVENT))}
          aria-label="گفتگو با دستیار آنتیک"
          aria-haspopup="dialog"
          className="group relative flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
        >
          <span className="flex h-8 w-11 items-center justify-center rounded-full bg-primary/15 text-primary transition-colors group-hover:bg-primary/25">
            <Sparkles className="h-[1.15rem] w-[1.15rem]" strokeWidth={2.1} aria-hidden />
          </span>
          <span className="font-body text-xs font-bold leading-none text-primary">
            دستیار
          </span>
        </button>

        {TABS.slice(3).map((tab) => (
          <TabLink key={tab.to} tab={tab} pathname={pathname} />
        ))}
      </div>
    </nav>
  );
}

function TabLink({
  tab,
  pathname,
}: {
  tab: (typeof TABS)[number];
  pathname: string;
}) {
  const isActive =
    tab.to === "/"
      ? pathname === "/"
      : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
  const Icon = tab.icon;

  return (
    <Link
      href={tab.to}
      className="group relative flex flex-1 flex-col items-center justify-center gap-1 rounded-xl py-2 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      aria-current={isActive ? "page" : undefined}
    >
      <span
        className={cn(
          "absolute inset-x-3 top-0 h-[2px] origin-center rounded-full bg-primary transition-transform duration-300",
          isActive ? "scale-x-100" : "scale-x-0",
        )}
        aria-hidden
      />
      <span
        className={cn(
          "flex h-8 w-11 items-center justify-center rounded-full transition-colors",
          isActive ? "bg-primary/[0.12]" : "group-hover:bg-secondary/50",
        )}
      >
        <Icon
          className={cn(
            "h-[1.2rem] w-[1.2rem]",
            isActive ? "text-primary" : "text-muted-foreground",
          )}
          strokeWidth={isActive ? 2.3 : 1.9}
          aria-hidden
        />
      </span>
      <span
        className={cn(
          "font-body text-xs leading-none",
          isActive ? "font-bold text-primary" : "text-muted-foreground",
        )}
      >
        {tab.label}
      </span>
    </Link>
  );
}
