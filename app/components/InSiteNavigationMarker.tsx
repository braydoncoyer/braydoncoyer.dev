"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

/**
 * Sets data-in-site on <html> the first time the path changes without a page
 * load, so globals.css can skip the entrance fade. A layout effect runs before
 * the new page paints. A reload starts over without the attribute.
 */
export function InSiteNavigationMarker() {
  const path = usePathname();
  const firstPath = useRef(path);

  useLayoutEffect(() => {
    if (path !== firstPath.current) {
      document.documentElement.setAttribute("data-in-site", "");
    }
  }, [path]);

  return null;
}
