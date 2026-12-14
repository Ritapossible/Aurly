"use client";

import { useEffect } from "react";

/**
 * A refresh opens the page at the header, not where the reader had scrolled to, even after
 * clicking an in-page link such as "Which gold?". Opening a link to a section (such as
 * /proof#test-run) from elsewhere still lands on that section.
 */
export function ScrollToTop() {
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const reload = nav?.type === "reload";
    if (reload && location.hash) history.replaceState(history.state, "", location.pathname + location.search);
    if (reload || !location.hash) window.scrollTo(0, 0);
  }, []);
  return null;
}
