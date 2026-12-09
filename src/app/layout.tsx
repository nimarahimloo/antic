import type { Metadata, Viewport } from "next";
import { Providers } from "@/lib/providers";
import { ThemeTokens } from "@/components/ThemeTokens";
import { vazirmatn } from "@/lib/fonts";
import "@/app/globals.css";
import "@/app/motion.css";
import "@/styles/design-system.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://antic-curtain.ir";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "پرده آنتیک | کاتالوگ پرده و آکسسوری",
    template: "%s | پرده آنتیک",
  },
  description: "پرده آنتیک - معرفی مجموعه پرده، رول، زبرا، رومن، پنل، شید و آکسسوری پرده آنتیک",
  keywords: ["پرده", "رول", "زبرا", "رومن", "پنل", "شید", "شناور", "آکسسوری پرده", "کاتالوگ پرده"],
  authors: [{ name: "پرده آنتیک" }],
  creator: "پرده آنتیک",
  publisher: "پرده آنتیک",
  robots: "index, follow",
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: siteUrl,
    siteName: "پرده آنتیک",
    title: "پرده آنتیک | کاتالوگ پرده و آکسسوری",
    description: "معرفی مجموعه پرده و آکسسوری پرده آنتیک",
    images: [
      {
        url: "/og-image.jpg",
        width: 1200,
        height: 630,
        alt: "پرده آنتیک",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "پرده آنتیک",
    description: "معرفی مجموعه پرده و آکسسوری پرده آنتیک",
    images: ["/og-image.jpg"],
  },
  verification: {
    google: "google-site-verification-code",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/apple-touch-icon.png",
  },
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#0B0B0B",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} scroll-smooth`} data-scroll-behavior="smooth">
      <head>
        <link rel="manifest" href="/manifest.json" />
        <script
          src="https://challenges.cloudflare.com/turnstile/v0/api.js"
          async
          defer
        ></script>
      </head>
      <body className="bg-background text-foreground font-body antialiased min-h-dvh">
        <ThemeTokens />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
