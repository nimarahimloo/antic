"use client";

import { type ReactNode } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import BottomTabBar from "@/components/BottomTabBar";
import StoriesBar from "@/components/stories/StoriesBar";
import RouteProgress from "@/components/RouteProgress";
import PageScrollbar from "@/components/PageScrollbar";
import ConsultationModal from "@/components/consultation/ConsultationModal";
import { STORIES_ENABLED, type StoryItem } from "@/lib/stories";
import dynamic from "next/dynamic";

const CustomerAssistant = dynamic(() => import("@/components/agent/CustomerAssistant"), { ssr: false });

/**
 * App chrome for public shells.
 * Skip link + main landmark for keyboard and assistive tech.
 */
export default function Layout({
  children,
  initialStories = null,
}: {
  children: ReactNode;
  /** Server-rendered stories so the under-header strip renders on first paint. */
  initialStories?: StoryItem[] | null;
}) {
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
      <RouteProgress />
      <PageScrollbar />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:right-3 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-primary-foreground"
      >
        پرش به محتوا
      </a>
      <Header />
      <main id="main-content" className="flex-1 pt-[var(--ds-header-h)] pb-[calc(5rem+env(safe-area-inset-bottom))] focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 md:pb-0" tabIndex={-1}>
        {STORIES_ENABLED ? <StoriesBar initialStories={initialStories} /> : null}
        {children}
      </main>
      <Footer />
      <BottomTabBar />
      <ConsultationModal />
      <CustomerAssistant />
    </div>
  );
}
