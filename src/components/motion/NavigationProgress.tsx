"use client";

import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";

/**
 * Thin gold progress line at the top of the viewport during route changes.
 */
export function NavigationProgress() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const reduceMotion = useReducedMotion();
  const [visible, setVisible] = useState(false);
  const [key, setKey] = useState(0);

  useEffect(() => {
    if (reduceMotion) return;
    setKey((k) => k + 1);
    setVisible(true);
    const done = window.setTimeout(() => setVisible(false), 480);
    return () => window.clearTimeout(done);
  }, [pathname, searchParams, reduceMotion]);

  if (reduceMotion) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key={key}
          className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2px] origin-right overflow-hidden"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          aria-hidden="true"
        >
          <motion.div
            className="h-full w-full bg-gradient-to-l from-primary via-accent to-primary shadow-[0_0_12px_hsl(var(--primary)/0.55)]"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            style={{ transformOrigin: "right center" }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
