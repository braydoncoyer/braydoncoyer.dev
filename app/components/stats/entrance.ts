import type { CSSProperties } from "react";

/**
 * Timing, in seconds, for an element that uses `animate-rise-in`. `from` is
 * the transform it starts at, if not 20px lower.
 */
export function entrance(
  delay: number,
  duration = 0.5,
  from?: string
): CSSProperties {
  return {
    animationDelay: `${delay}s`,
    animationDuration: `${duration}s`,
    ...(from && { "--rise-from": from }),
  } as CSSProperties;
}
