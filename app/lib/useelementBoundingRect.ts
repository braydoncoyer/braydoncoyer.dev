import { useCallback, useEffect, useState } from "react";

interface Position {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Only follows scroll and resize while `isTracking`. Call the returned function
// right before turning it on, so the first render already has the position.
export function useElementBoundingRect(
  ref: React.RefObject<HTMLElement>,
  isTracking: boolean,
): [Position, () => void] {
  const [boundingRect, setBoundingRect] = useState<Position>({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  });

  const updateRect = useCallback(() => {
    const rect = ref.current?.getBoundingClientRect();
    setBoundingRect({
      x: rect?.left ?? 0,
      y: rect?.top ?? 0,
      width: rect?.width ?? 0,
      height: rect?.height ?? 0,
    });
  }, [ref]);

  useEffect(() => {
    if (!isTracking) return;

    window.addEventListener("resize", updateRect);
    window.addEventListener("scroll", updateRect);

    return () => {
      window.removeEventListener("resize", updateRect);
      window.removeEventListener("scroll", updateRect);
    };
  }, [isTracking, updateRect]);

  return [boundingRect, updateRect];
}
