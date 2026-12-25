"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

let hasVisited = false;

export default function Template({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  useEffect(() => {
    window.scrollTo(0, 0);

    // The wall is static, so the browser reuses it for five minutes. Check for
    // new notes when someone comes back to it in the same tab.
    if (hasVisited) router.refresh();
    hasVisited = true;
  }, [router]);

  return children;
}
