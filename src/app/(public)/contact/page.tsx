import type { Metadata } from "next";
import { ContactPageContent } from "@/components/ContactPageContent";
import { pageMetadata } from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = pageMetadata({
  title: "تماس و مشاوره",
  description:
    "درخواست مشاوره طراحی و سفارش پرده آنتیک — پاسخ‌گویی تخصصی برای فضاهای مسکونی و اداری.",
  path: "/contact",
});

export default async function ContactPage() {
  return <ContactPageContent />;
}
