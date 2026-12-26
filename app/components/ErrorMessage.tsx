"use client";

import { useLayoutEffect, useState } from "react";

const reload = () => window.location.reload();

/**
 * React never retries a script that failed to download, so the page stays
 * broken until it is reloaded. Once is enough: if this document already is a
 * reload of the same page, another one won't help and could go on forever.
 */
function canReloadByItself(error: Error) {
  if (error.name !== "ChunkLoadError") return false;
  const [load] = performance.getEntriesByType("navigation");
  if (!load) return false;
  const wasReload = (load as PerformanceNavigationTiming).type === "reload";
  return !wasReload || new URL(load.name).pathname !== location.pathname;
}

// Every page downloads this, so it does without Button and PageTitle: their
// imports would add about 50 KB of scripts to an article.
export function ErrorMessage({ error }: { error: Error }) {
  const [reloading, setReloading] = useState<"now" | "when online">();

  // In an effect, because the address still is the previous page's in render
  useLayoutEffect(() => {
    if (!canReloadByItself(error)) return;
    if (navigator.onLine) {
      setReloading("now");
      reload();
      return;
    }
    setReloading("when online");
    window.addEventListener("online", reload, { once: true });
    return () => window.removeEventListener("online", reload);
  }, [error]);

  let title = "Something went wrong";
  let text = "This page didn't load properly. Reloading it usually helps.";
  if (reloading === "now") {
    title = "One moment";
    text = "Part of this page didn't download, so it's loading again.";
  } else if (reloading === "when online") {
    title = "You're offline";
    text = "This page will load as soon as you're connected again.";
  }

  return (
    <div role="alert" className="space-y-6 px-3 py-24 text-center md:py-32">
      <h1 className="text-balance text-5xl font-medium tracking-tighter text-text-primary md:text-6xl md:leading-[64px]">
        {title}
      </h1>
      <p className="text-balance text-lg text-text-secondary">{text}</p>
      <div className="flex items-center justify-center gap-6 text-sm font-medium">
        <button
          type="button"
          onClick={reload}
          className="rounded-md border border-border-primary bg-white px-4 py-2.5 text-indigo-600"
        >
          Reload
        </button>
        {/* A full page load, because the scripts already here may be broken */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="py-2.5 text-indigo-600">
          Go to the homepage
        </a>
      </div>
    </div>
  );
}
