"use client";

import { ShadowBox } from "./ShadowBox";
import { OptimizedImage } from "./OptimizedImage";

interface AnimatedMobilePhotosProps {
  delay: number;
}

export function AnimatedMobilePhotos({ delay }: AnimatedMobilePhotosProps) {
  return (
    <div className="relative -mx-12 lg:hidden">
      <div className="relative w-full overflow-hidden py-12">
        <div className="flex items-center justify-center space-x-14">
          <div
            className="relative w-fit motion-safe:animate-rise-in"
            style={{ animationDuration: "0.4s", animationDelay: `${delay}s` }}
          >
            <ShadowBox width={170} height={252}></ShadowBox>
            <OptimizedImage
              className="absolute left-0 top-2 h-[245px] w-[163px] rotate-[-5deg] rounded-lg object-cover"
              src="/c3_speaker_head.png"
              // The size the square source is drawn at once object-cover fills
              // the box, not the box size. Stays lazy because the fan is hidden
              // from lg up.
              width={245}
              height={245}
              alt="A headshot"
            />
          </div>
          <div
            className="relative w-fit motion-safe:animate-rise-in"
            style={{
              animationDuration: "0.4s",
              animationDelay: `${delay + 0.1}s`,
            }}
          >
            <ShadowBox width={188} height={278}></ShadowBox>
            <OptimizedImage
              className="absolute left-0 top-0 h-[280px] w-[190px] rotate-[-8deg] rounded-lg object-cover shadow-lg shadow-black/20"
              src="/braydon_speaking_photo.jpeg"
              width={280}
              height={280}
              alt="A headshot"
            />
          </div>
          <div
            className="relative w-fit motion-safe:animate-rise-in"
            style={{
              animationDuration: "0.4s",
              animationDelay: `${delay + 0.2}s`,
            }}
          >
            <ShadowBox width={170} height={252}></ShadowBox>
            <OptimizedImage
              className="absolute left-0 top-0 h-[245px] w-[163px] rotate-[10deg] rounded-lg object-cover shadow-lg shadow-black/20"
              src="/braydon_headshot_4.jpg"
              width={245}
              height={245}
              alt="A headshot"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
