"use client";

import { useState, type KeyboardEvent, type MouseEvent } from "react";
import { OptimizedImage } from "./OptimizedImage";

// The poster that had focus is gone by now, so hand focus to the player.
function focusPlayer(player: HTMLIFrameElement | null) {
  player?.focus({ preventScroll: true });
}

/**
 * Shows a poster and only loads YouTube's player (over 1 MB) when it is played.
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
  const [playing, setPlaying] = useState(false);
  const id = new URL(url).searchParams.get("v");

  if (playing) {
    return (
      <iframe
        ref={focusPlayer}
        className="bg-black"
        width={width}
        height={height}
        src={`https://www.youtube.com/embed/${id}?autoplay=1`}
        title={title}
        frameBorder="0"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
      />
    );
  }

  function handleClick(event: MouseEvent) {
    // Leave "open in a new tab" clicks to the browser.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return;
    event.preventDefault();
    setPlaying(true);
  }

  // Links only react to Enter, but this one acts as a button.
  function handleKeyDown(event: KeyboardEvent) {
    if (event.key !== " ") return;
    event.preventDefault();
    setPlaying(true);
  }

  return (
    <a
      href={url}
      role="button"
      aria-label={`Play video: ${title}`}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className="group relative mb-8 block bg-black"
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
      <svg
        className="absolute left-1/2 top-1/2 w-[68px] -translate-x-1/2 -translate-y-1/2 text-red-600 group-hover:text-red-700"
        viewBox="0 0 68 48"
        aria-hidden="true"
      >
        <rect width="68" height="48" rx="12" fill="currentColor" />
        <path d="M27 14v20l18-10z" fill="#fff" />
      </svg>
    </a>
  );
}
