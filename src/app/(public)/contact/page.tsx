import type { Metadata } from "next";
import { ContactPageContent } from "@/components/ContactPageContent";
import { pageMetadata } from "@/lib/seo";
import { getSiteContact } from "@/lib/server-data";
import {
  SITE_PHONE,
  SITE_PHONE_DISPLAY,
  SITE_PHONE_SECONDARY,
  SITE_PHONE_SECONDARY_DISPLAY,
  SITE_EMAIL,
  SITE_ADDRESS,
} from "@/lib/siteContact";

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  title: "تماس و مشاوره",
  description:
    "برای مشاوره طراحی، هماهنگی بازدید یا سفارش پرده پیام بگذارید یا تماس بگیرید؛ در ساعات کاری پاسخ می‌دهیم.",
  path: "/contact",
});

export default async function ContactPage() {
  const contact = await getSiteContact().catch(() => ({
    phone: `+98${SITE_PHONE.slice(1)}`,
    phoneDisplay: SITE_PHONE_DISPLAY,
    phoneSecondary: `+98${SITE_PHONE_SECONDARY.slice(1)}`,
    phoneSecondaryDisplay: SITE_PHONE_SECONDARY_DISPLAY,
    email: SITE_EMAIL,
    address: SITE_ADDRESS,
  }));

  return <ContactPageContent contact={contact} />;
}
