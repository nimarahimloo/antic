"use client";

import { useEffect, useState, type ReactNode } from "react";

let ready = false;

export function PageEnter({ children }: { children: ReactNode }) {
  const [animate] = useState(() => ready);
  useEffect(() => {
    ready = true;
  }, []);
  return <div className={animate ? "page-enter" : undefined}>{children}</div>;
}
