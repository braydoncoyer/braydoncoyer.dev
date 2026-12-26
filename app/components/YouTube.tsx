"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
} from "react";
import { OptimizedImage } from "./OptimizedImage";

// Can a click on our poster start the player with sound? Chrome and Firefox
// pass the click on to the embed. Safari, and so every iPhone browser, wants a
// click inside it. No API answers this directly, so look for the autoplay APIs
// that only the first two have. A wrong "no" is harmless: see below.
function clickStartsPlayer() {
  return "featurePolicy" in document || "getAutoplayPolicy" in navigator;
}

/**
 * Shows a poster and only loads YouTube's player (over 1 MB) when it is played.
 * Where our click can't start it, the ordinary player loads as the reader gets
 * close instead, so that one click is always enough.
 * The poster is ours: save the video's thumbnail as public/youtube/<id>.jpg.
 * Without JavaScript it is a plain link to the video.
 */
export function YouTube({
  url,
  title,
  width = "100%",
  height = 515,
}: {
  url: string; // https://www.youtube.com/watch?v=<id>
  title: string;
  width?: number | string;
  height?: number;
}) {
  const [player, setPlayer] = useState<"none" | "waiting" | "playing">("none");
  const [loading, setLoading] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLIFrameElement>(null);
  const id = new URL(url).searchParams.get("v");

  useEffect(() => {
    if (clickStartsPlayer() || !boxRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        setPlayer("waiting");
      },
      { rootMargin: "500px 0px" },
    );
    observer.observe(boxRef.current);
    return () => observer.disconnect();
  }, []);

  // The poster had focus, and it can't be used any more.
  useEffect(() => {
    if (player === "playing") playerRef.current?.focus({ preventScroll: true });
  }, [player]);

  function handleClick(event: MouseEvent) {
    // Leave "open in a new tab" clicks to the browser. Offline, the link opens
    // a tab that can retry, and the poster stays usable.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    if (!navigator.onLine) return;
    event.preventDefault();
    setPlayer("playing");
    setLoading(true);
  }

  // Links only react to Enter, but this one acts as a button.
  function handleKeyDown(event: KeyboardEvent<HTMLAnchorElement>) {
    if (event.key !== " ") return;
    event.preventDefault();
    event.currentTarget.click();
  }

  return (
    <div
      ref={boxRef}
      className="relative mb-8 bg-black"
      style={{ width, height }}
    >
      {/* The image covers the box, so its height decides how wide it is drawn. */}
      <OptimizedImage
        src={`/youtube/${id}.jpg`}
        alt=""
        fill
        sizes={`${Math.ceil((height * 16) / 9)}px`}
        className="object-cover"
      />
      {player === "none" && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          role="button"
          aria-label={`Play video: ${title}`}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          className="group absolute inset-0"
        >
          <svg
            className="absolute left-1/2 top-1/2 w-[68px] -translate-x-1/2 -translate-y-1/2 text-red-600 group-hover:text-red-700"
            viewBox="0 0 68 48"
            aria-hidden="true"
          >
            <rect width="68" height="48" rx="12" fill="currentColor" />
            <path d="M27 14v20l18-10z" fill="#fff" />
          </svg>
        </a>
      )}
      {player !== "none" && (
        <iframe
          ref={playerRef}
          className="absolute inset-0 mb-0 h-full w-full"
          src={`https://www.youtube.com/embed/${id}${player === "playing" ? "?autoplay=1" : ""}`}
          title={title}
          onLoad={() => setLoading(false)}
          frameBorder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
      {loading && (
        <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 p-3">
          <span className="block h-8 w-8 rounded-full border-4 border-white/30 border-t-white motion-safe:animate-spin" />
        </span>
      )}
    </div>
  );
}
