"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

/**
 * The harmony background manager moved into the site settings page as the
 * «هارمونی بافت و رنگ» tab. Keep this route as a deep link so old
 * bookmarks/links land on the right tab.
 */
export default function FabricLibraryRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin/settings/?tab=harmony");
  }, [router]);

  return (
    <div className="flex items-center justify-center gap-3 py-20" role="status" aria-busy="true">
      <Loader2 className="h-6 w-6 animate-spin text-primary" aria-hidden="true" />
      <p className="font-body text-sm text-muted-foreground">در حال انتقال به تنظیمات سایت…</p>
    </div>
  );
}
