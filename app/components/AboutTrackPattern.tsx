"use client";

import { useScroll, motion } from "framer-motion";
import React, { useEffect, useRef, useState } from "react";

// M145 0.5 — the path's first point, until getPointAtLength can measure it.
const PATH_START = { x: 145, y: 0.5 };

const TRACK_PATH =
  "M145 0.49999L145 43C145 51.8365 137.836 59 129 59L19.9999 59C11.1633 59 3.99987 66.1634 3.99987 75L3.99962 515C3.99961 523.837 11.163 531 19.9996 531L256 531C264.836 531 272 538.163 272 547L272 830.373C272 834.616 270.314 838.686 267.314 841.686L78.6861 1030.31C75.6855 1033.31 71.6158 1035 67.3724 1035L19.9996 1035C11.163 1035 3.99959 1042.16 3.99959 1051L3.99963 1471C3.99963 1479.84 11.1631 1487 19.9996 1487L256 1487C264.836 1487 272 1494.16 272 1503L272 1757C272 1765.84 279.163 1773 288 1773L380 1773";

// The glow around the dot as [distance from the dot, opacity]. These values
// trace a 120px circle with a 15px blur, without running a blur filter each
// time the dot moves.
const GLOW_RADIUS = 165;
const GLOW_STOPS = [
  [0, 0.3],
  [80, 0.299],
  [90, 0.292],
  [100, 0.269],
  [110, 0.217],
  [120, 0.141],
  [130, 0.069],
  [140, 0.024],
  [150, 0.006],
  [GLOW_RADIUS, 0],
];

const svgProps = {
  width: "380",
  height: "1787",
  viewBox: "-10 -10 380 1795",
  fill: "none",
  xmlns: "http://www.w3.org/2000/svg",
  "aria-hidden": true,
};

/**
 * Progress along the timeline path.
 *
 * The original offset was ["start center", "end center"]: 0 when the path's
 * top hits the viewport center, 1 when its bottom does. On a tall window the
 * path already starts above that center at scroll 0, so the 0-progress scroll
 * position is negative and unreachable. The dot then rests partway down the
 * path (just past the first curve) no matter how far you scroll back up.
 *
 * Anchor the start of the range at scroll 0 when that center boundary is
 * above the page. When the boundary is still below the fold, keep it, so the
 * dot still waits at the start until the path reaches the center.
 */
function trackScrollProgress({
  scrollY,
  docTop,
  height,
  viewportHeight,
}: {
  scrollY: number;
  docTop: number;
  height: number;
  viewportHeight: number;
}) {
  if (height <= 0 || viewportHeight <= 0) return 0;

  const naturalStart = docTop - viewportHeight / 2;
  const naturalEnd = docTop + height - viewportHeight / 2;
  const start = Math.max(0, naturalStart);
  const range = naturalEnd - start;
  if (range <= 0) return 0;

  return Math.min(1, Math.max(0, (scrollY - start) / range));
}

export function AboutTrackPattern() {
  const containerRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const pathLengthRef = useRef(0);
  const [position, setPosition] = useState(PATH_START);
  const { scrollY } = useScroll();

  useEffect(() => {
    const update = () => {
      const container = containerRef.current;
      const path = pathRef.current;
      if (!container || !path) return;

      const rect = container.getBoundingClientRect();
      // The track SVG is display:none below the lg breakpoint.
      if (rect.height <= 0) return;

      if (pathLengthRef.current <= 0) {
        pathLengthRef.current = path.getTotalLength();
      }
      const pathLength = pathLengthRef.current;
      if (pathLength <= 0) return;

      const progress = trackScrollProgress({
        scrollY: window.scrollY,
        docTop: rect.top + window.scrollY,
        height: rect.height,
        viewportHeight: window.innerHeight,
      });
      const point = path.getPointAtLength(pathLength * progress);
      setPosition((current) =>
        current.x === point.x && current.y === point.y
          ? current
          : { x: point.x, y: point.y },
      );
    };

    update();
    const unsubscribe = scrollY.on("change", update);
    window.addEventListener("resize", update);
    // Content above the path (photos, type) can change its document offset
    // without a window resize or a scroll.
    const observer = new ResizeObserver(update);
    observer.observe(document.body);

    return () => {
      unsubscribe();
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [scrollY]);

  // Three stacked SVGs, bottom to top: glow, track, dot. The track's inner
  // shadow is slow to paint in Safari, so there it gets its own layer that the
  // moving glow and dot can't repaint. Only Safari supports the font value in
  // the supports-[] check: other browsers paint this fast enough already, and
  // in Chrome the extra layer makes the photos that overlap it look softer.
  return (
    <div ref={containerRef} className="relative">
      <svg
        {...svgProps}
        className="user-select-none pointer-events-none hidden lg:block"
      >
        <defs>
          <radialGradient id="aboutTrackGlow">
            {GLOW_STOPS.map(([distance, opacity]) => (
              <stop
                key={distance}
                offset={distance / GLOW_RADIUS}
                stopColor="#AE90FF"
                stopOpacity={opacity}
              />
            ))}
          </radialGradient>

          {/* Create a mask using the path */}
          <mask id="pathMask">
            <path
              d={TRACK_PATH}
              stroke="white"
              strokeWidth="8"
              strokeLinejoin="round"
              fill="none"
            />
          </mask>
        </defs>

        {/* Container for masked elements */}
        <g mask="url(#pathMask)">
          {/* Glowing circle */}
          <motion.circle
            cx={position.x}
            cy={position.y}
            r={GLOW_RADIUS}
            fill="url(#aboutTrackGlow)"
            transition={{
              type: "spring",
              damping: 20,
              stiffness: 100,
              mass: 0.5,
            }}
          />
        </g>
      </svg>

      <svg
        {...svgProps}
        className="user-select-none pointer-events-none absolute inset-0 hidden supports-[font:-apple-system-body]:will-change-transform lg:block"
      >
        <defs>
          <filter
            id="filter0_i_395_898"
            x="0"
            y="0.5"
            width="380"
            height="1778"
            filterUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feFlood floodOpacity="0" result="BackgroundImageFix" />
            <feBlend
              mode="normal"
              in="SourceGraphic"
              in2="BackgroundImageFix"
              result="shape"
            />
            <feColorMatrix
              in="SourceAlpha"
              type="matrix"
              values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0"
              result="hardAlpha"
            />
            <feOffset dy="2" />
            <feGaussianBlur stdDeviation="0.75" />
            <feComposite in2="hardAlpha" operator="arithmetic" k2="-1" k3="1" />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 0.647059 0 0 0 0 0.682353 0 0 0 0 0.721569 0 0 0 0.32 0"
            />
            <feBlend
              mode="normal"
              in2="shape"
              result="effect1_innerShadow_395_898"
            />
          </filter>
        </defs>
        <g filter="url(#filter0_i_395_898)">
          <path
            ref={pathRef}
            d={TRACK_PATH}
            stroke="#D6DADE"
            strokeOpacity="0.24"
            strokeWidth="8"
            strokeLinejoin="round"
          />
        </g>
      </svg>

      <svg
        {...svgProps}
        className="user-select-none pointer-events-none absolute inset-0 hidden lg:block"
      >
        <motion.circle
          className="fill-indigo-600"
          cx={position.x}
          cy={position.y}
          r="10"
          transition={{
            type: "spring",
            damping: 20,
            stiffness: 100,
            mass: 0.5,
          }}
        />
      </svg>
    </div>
  );
}
