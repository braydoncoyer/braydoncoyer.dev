"use client";

import { useEffect, useState } from "react";

// Runs while the HTML is being parsed, before first paint, so a page that was
// prerendered in a previous year never shows the old year, even briefly.
const setYearBeforePaint =
  "document.currentScript.previousElementSibling.textContent=new Date().getFullYear()";

// Renders the server's year into the HTML, corrects it with an inline script
// before paint, then keeps React's state in sync on mount.
export function CurrentYear({ initialYear }: { initialYear: number }) {
  const [year, setYear] = useState(initialYear);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <>
      {/* The inline script may have changed this text before hydration. */}
      <span suppressHydrationWarning>{year}</span>
      <script
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: setYearBeforePaint }}
      />
    </>
  );
}
