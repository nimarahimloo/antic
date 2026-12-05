"use client";

import { Home, ShoppingBag, Images, Phone } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { to: "/", label: "خانه", icon: Home },
  { to: "/catalog", label: "کاتالوگ", icon: Images },
  { to: "/shop", label: "فروشگاه", icon: ShoppingBag },
  { to: "/contact", label: "تماس", icon: Phone },
];

export default function BottomTabBar() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-50 flex min-h-14 md:hidden border-t border-border bg-background/95 backdrop-blur-lg"
      dir="rtl"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      aria-label="ناوبری پایین"
    >
      {TABS.map((tab) => {
        const isActive =
          tab.to === "/"
            ? pathname === "/"
            : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
        const Icon = tab.icon;

        return (
          <Link
            key={tab.to}
            href={tab.to}
            className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 py-2.5 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
            aria-current={isActive ? "page" : undefined}
          >
            <span
              className={`absolute inset-x-2 top-0 h-0.5 origin-center rounded-full bg-primary transition-transform duration-300 ${
                isActive ? "scale-x-100" : "scale-x-0"
              }`}
            />
            <div className={`transition-transform duration-300 ${isActive ? "scale-110" : ""}`}>
              <Icon
                className={`h-5 w-5 ${
                  isActive ? "text-primary" : "text-muted-foreground"
                }`}
                strokeWidth={isActive ? 2.5 : 2}
              />
            </div>
            <span
              className={`font-body text-[11px] leading-none ${
                isActive ? "text-primary font-bold" : "text-muted-foreground"
              }`}
            >
              {tab.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
