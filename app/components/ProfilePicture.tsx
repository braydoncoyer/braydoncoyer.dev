"use client";

import { useState, useEffect, useRef } from "react";
import { getImageProps } from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { useArrivedInSite } from "../hooks/useArrivedInSite";

// getImageProps instead of <Image> so the animated element stays a plain
// motion.img and only its source changes.
function getPhotoSource(src: string, unoptimized: boolean) {
  const { props } = getImageProps({
    src,
    alt: "",
    width: 100,
    height: 100,
    unoptimized,
  });
  // srcSet first: some browsers fetch src right away if it is set alone.
  return { srcSet: props.srcSet, src: props.src };
}

export function ProfilePicture() {
  const arrivedInSite = useArrivedInSite();
  const [imageSrc, setImageSrc] = useState("/braydon_headshot_1.jpeg");
  const [isChanging, setIsChanging] = useState(false);
  // Photos the image optimizer failed on. These show the original file.
  const [failedSrcs, setFailedSrcs] = useState<string[]>([]);
  const nextSrc = useRef<string | null>(null);

  const markFailed = (src: string) =>
    setFailedSrcs((srcs) => (srcs.includes(src) ? srcs : [...srcs, src]));

  // Load the next photo before swapping, so the current one stays visible on a
  // slow connection. If the next photo can't load at all, nothing changes.
  const showWhenLoaded = (src: string, unoptimized: boolean) => {
    nextSrc.current = src;
    const source = getPhotoSource(src, unoptimized);
    const image = new Image();
    image.onload = () => {
      if (nextSrc.current !== src) return;
      setIsChanging(true);
      setImageSrc(src);
    };
    image.onerror = () => {
      if (unoptimized || nextSrc.current !== src) return;
      markFailed(src);
      showWhenLoaded(src, true);
    };
    if (source.srcSet) image.srcset = source.srcSet;
    image.src = source.src;
  };

  const changeImage = () => {
    const images = [
      "/braydon_headshot_1.jpeg",
      "/braydon_headshot_3.jpg",
      "/braydon_speaking_photo.jpeg",
      "/braydon_headshot_4.jpg",
      "/braydon_react_miami_headshot.jpg",
    ];
    const availableImages = images.filter((img) => img !== imageSrc);
    const randomIndex = Math.floor(Math.random() * availableImages.length);
    const src = availableImages[randomIndex];
    showWhenLoaded(src, failedSrcs.includes(src));
  };

  useEffect(() => {
    changeImage();
  }, []);

  return (
    <div className="relative my-5 md:mt-9">
      <div className="relative">
        <motion.svg
          className="mx-auto"
          width="148"
          height="148"
          viewBox="0 0 148 148"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          animate={isChanging ? { scale: 0.95 } : { scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 10,
          }}
          onAnimationComplete={() => setIsChanging(false)}
        >
          <circle
            cx="74"
            cy="74"
            r="73.5"
            stroke="#D6DADE"
            strokeOpacity="0.5"
          />
          <g filter="url(#filter0_i_0_1)">
            <rect
              x="16"
              y="16"
              width="116"
              height="116"
              rx="58"
              fill="#F7F7F8"
            />
            <rect
              x="16.75"
              y="16.75"
              width="114.5"
              height="114.5"
              rx="57.25"
              stroke="#D6DADE"
              strokeOpacity="0.5"
              strokeWidth="1.5"
            />
          </g>
          <defs>
            <filter
              id="filter0_i_0_1"
              x="16"
              y="14"
              width="116"
              height="118"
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
              <feOffset dy="-2" />
              <feGaussianBlur stdDeviation="1" />
              <feComposite
                in2="hardAlpha"
                operator="arithmetic"
                k2="-1"
                k3="1"
              />
              <feColorMatrix
                type="matrix"
                values="0 0 0 0 0.647059 0 0 0 0 0.682353 0 0 0 0 0.721569 0 0 0 0.5 0"
              />
              <feBlend
                mode="normal"
                in2="shape"
                result="effect1_innerShadow_0_1"
              />
            </filter>
          </defs>
        </motion.svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <AnimatePresence mode="wait" initial={!arrivedInSite}>
            <motion.img
              key={imageSrc}
              className="h-[100px] w-[100px] cursor-pointer rounded-full object-cover transition-opacity hover:opacity-90"
              {...getPhotoSource(imageSrc, failedSrcs.includes(imageSrc))}
              alt=""
              onError={() => markFailed(imageSrc)}
              onClick={changeImage}
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{
                type: "spring",
                stiffness: 300,
                damping: 20,
              }}
            />
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
