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
  const normalizedSrc = src?.trim() ?? "";
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const isSrcFailed = Boolean(normalizedSrc) && failedSrc === normalizedSrc;
  const usingFallback =
    !normalizedSrc ||
    isSrcFailed ||
    imageSource === "category_fallback" ||
    normalizedSrc.startsWith("/images/news/");
  const activeSrc = isSrcFailed || !normalizedSrc ? fallbackSrc : normalizedSrc;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={activeSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onLoad={(e) => {
          const img = e.currentTarget;
          if (
            activeSrc !== fallbackSrc &&
            normalizedSrc &&
            (img.naturalWidth < 140 || img.naturalHeight < 80)
          ) {
            setFailedSrc(normalizedSrc);
          }
        }}
        onError={() => {
          if (activeSrc !== fallbackSrc && normalizedSrc) {
            setFailedSrc(normalizedSrc);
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
