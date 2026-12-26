"use client";

import { useEffect, useState } from "react";

// Long enough to skip links the pointer only passes over, and well inside the
// 200ms the popover waits before opening.
const LOAD_DELAY = 50;

interface LinkPreviewImageProps {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** The link is hovered or focused, so its screenshot is about to be needed */
  isLinkActive: boolean;
}

export function LinkPreviewImage({
  src,
  alt,
  width,
  height,
  isLinkActive,
}: LinkPreviewImageProps) {
  const [shouldLoad, setShouldLoad] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    if (!isLinkActive || isLoaded) return;

    const timeout = setTimeout(() => {
      setShouldLoad(true);
      setHasError(false); // Try again if an earlier hover failed
    }, LOAD_DELAY);
    return () => clearTimeout(timeout);
  }, [isLinkActive, isLoaded]);

  // If there's an error, don't render anything (graceful degradation)
  if (hasError) {
    return null;
  }

  // Calculate display dimensions (scaled down for the popover)
  const displayWidth = 320;
  const displayHeight = Math.round((height / width) * displayWidth);

  return (
    <div
      className="relative overflow-hidden"
      style={{ width: displayWidth, height: displayHeight }}
    >
      {/* Loading skeleton */}
      {!isLoaded && (
        <div className="absolute inset-0 animate-pulse bg-gradient-to-r from-slate-100 via-slate-200 to-slate-100 bg-[length:200%_100%]" />
      )}

      {/* Image with CSS transition */}
      <img
        src={shouldLoad ? src : undefined}
        alt={alt}
        width={displayWidth}
        height={displayHeight}
        className="h-full w-full object-cover object-top transition-opacity duration-200"
        style={{ opacity: isLoaded ? 1 : 0 }}
        onLoad={() => setIsLoaded(true)}
        onError={() => setHasError(true)}
      />
    </div>
  );
}
