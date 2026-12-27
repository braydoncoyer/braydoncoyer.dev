import type { CSSProperties } from "react";

/**
 * Timing, in seconds, for an element with one of the `animate-stats-*`
 * classes. `from` is the transform that `animate-stats-in` starts at.
 */
export function entrance(
  delay: number,
  duration?: number,
  from?: string,
): CSSProperties {
  return {
    animationDelay: `${delay}s`,
    ...(duration && { animationDuration: `${duration}s` }),
    ...(from && { "--stats-from": from }),
  } as CSSProperties;
}
