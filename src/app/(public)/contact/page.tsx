import type { Metadata } from "next";
import { ContactPageContent } from "@/components/ContactPageContent";
import { pageMetadata } from "@/lib/seo";
import { getSiteContact } from "@/lib/server-data";

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  title: "تماس و مشاوره",
  description:
    "برای مشاوره طراحی، هماهنگی بازدید یا سفارش پرده پیام بگذارید یا تماس بگیرید؛ در ساعات کاری پاسخ می‌دهیم.",
  path: "/contact",
});

export default async function ContactPage() {
  const contact = await getSiteContact().catch(() => ({
    phone: "+982191000000",
    phoneDisplay: "۰۲۱-۹۱۰۰۰۰۰۰",
    email: "info@antic-curtain.ir",
    address: "تهران، نمایشگاه دائمی پرده آنتیک",
  }));

  return <ContactPageContent contact={contact} />;
}
