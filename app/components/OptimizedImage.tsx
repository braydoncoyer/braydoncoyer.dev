"use client";

import { useCallback, useState, type SyntheticEvent } from "react";
import Image, { type ImageProps } from "next/image";

function getSrcUrl(src: ImageProps["src"]) {
  if (typeof src === "string") return src;
  return "default" in src ? src.default.src : src.src;
}

/**
 * next/image that shows the original file if the optimizer fails, for example
 * when the image quota runs out. If the original fails too, it stops there.
 */
export function OptimizedImage({
  src,
  alt,
  unoptimized,
  onError,
  ...props
}: ImageProps) {
  const url = getSrcUrl(src);
  // Remembering which image failed means a new src starts out optimized again.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  // next/image reloads the image whenever this function changes, so keep it stable.
  const handleError = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => {
      setFailedUrl(url);
      onError?.(event);
    },
    [url, onError],
  );

  return (
    <Image
      {...props}
      src={src}
      alt={alt}
      unoptimized={unoptimized || failedUrl === url}
      onError={handleError}
    />
  );
}
