"use client";

import { useState, useEffect } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";

import { cn } from "../lib/utils";
import { OptimizedImage } from "./OptimizedImage";
import { getRandomNumberInRange } from "@/app/lib/getRandomNumberInRange";

type Direction = "left" | "right";

const getRandomTilt = (direction?: Direction) =>
  getRandomNumberInRange(1, 4) * (direction === "left" ? -1 : 1);

export const Photo = ({
  src,
  alt,
  className,
  direction,
  width,
  height,
  coverWidth = Math.max(width, height),
  startTilted = false,
  ...props
}: {
  src: string;
  alt: string;
  className?: string;
  direction?: Direction;
  width: number;
  height: number;
  /**
   * How wide the source is drawn once object-cover has filled the box. The
   * default suits square and portrait sources. A landscape source is drawn
   * wider than its box, so pass height * (source width / source height).
   */
  coverWidth?: number;
  /** Skip the turn from straight to tilted. Must be false on the server. */
  startTilted?: boolean;
}) => {
  const [rotation, setRotation] = useState<number>(() =>
    startTilted ? getRandomTilt(direction) : 0,
  );
  const x = useMotionValue(200);
  const y = useMotionValue(200);

  useEffect(() => {
    if (!startTilted) setRotation(getRandomTilt(direction));
  }, [direction, startTilted]);

  function handleMouse(event) {
    const rect = event.currentTarget.getBoundingClientRect();
    x.set(event.clientX - rect.left);
    y.set(event.clientY - rect.top);
  }

  const resetMouse = () => {
    x.set(200);
    y.set(200);
  };

  return (
    <motion.div
      drag
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      whileTap={{ scale: 1.2, zIndex: 9999 }}
      whileHover={{
        scale: 1.1,
        rotateZ: 2 * (direction === "left" ? -1 : 1),
        zIndex: 9999,
      }}
      whileDrag={{
        scale: 1.1,
        zIndex: 9999,
      }}
      initial={startTilted ? false : { rotate: 0 }}
      animate={{ rotate: rotation }}
      style={{
        width,
        height,
        perspective: 400,
        transform: `rotate(0deg) rotateX(0deg) rotateY(0deg)`,
        zIndex: 1,
        WebkitTouchCallout: "none",
        WebkitUserSelect: "none",
        userSelect: "none",
        touchAction: "none",
      }}
      className={cn(
        className,
        "relative mx-auto shrink-0 cursor-grab active:cursor-grabbing",
      )}
      onMouseMove={handleMouse}
      onMouseLeave={resetMouse}
      draggable={false}
      tabIndex={0}
    >
      <div className="relative h-full w-full overflow-hidden rounded-lg shadow-sm shadow-slate-900/30">
        <OptimizedImage
          className={cn("absolute inset-0 h-full w-full rounded-lg object-cover")}
          width={coverWidth}
          height={height}
          src={src}
          alt={alt}
          {...props}
          draggable={false}
        />
      </div>
    </motion.div>
  );
};
