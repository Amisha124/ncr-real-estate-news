"use client";

import { useState } from "react";

interface NewsThumbnailProps {
  src: string;
  fallbackSrc?: string;
  alt: string;
  imageSource?:
    | "rss_media"
    | "og_image"
    | "publisher_image"
    | "category_fallback";
  className?: string;
}

export function NewsThumbnail({
  src,
  fallbackSrc = "/images/news/delhi-policy.svg",
  alt,
  imageSource,
  className = "w-full h-full object-cover",
}: NewsThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const usingFallback =
    !src || failedSrc === src || imageSource === "category_fallback";
  const activeSrc = failedSrc === src ? fallbackSrc : src || fallbackSrc;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={activeSrc}
        alt={alt}
        loading="eager"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => {
          if (activeSrc !== fallbackSrc) {
            setFailedSrc(src);
          }
        }}
        className={className}
      />
      {usingFallback && (
        <span
          className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-slate-950/75 text-[9px] font-semibold uppercase tracking-wide text-slate-200 border border-white/15 pointer-events-none"
          title="Category illustration shown when publisher image is unavailable"
        >
          Illustration
        </span>
      )}
    </>
  );
}
