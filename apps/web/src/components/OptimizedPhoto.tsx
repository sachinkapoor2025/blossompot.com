"use client";

import { useState } from "react";
import {
  blogCardImage,
  blogHeroImage,
  fallbackImageElement,
  framedImage,
  type StorefrontImageAttrs,
} from "@/lib/storefront-image";

type OptimizedPhotoProps = {
  src: string;
  alt: string;
  className?: string;
  width?: number;
  height?: number;
  /** CSS box width used when `kind` is `frame`. */
  displayWidth?: number;
  priority?: boolean;
  kind?: "frame" | "blog-card" | "blog-hero";
  /** Called when the original URL also fails. */
  onFail?: () => void;
};

function attrsFor(src: string, kind: OptimizedPhotoProps["kind"], displayWidth: number): StorefrontImageAttrs {
  if (kind === "blog-hero") return blogHeroImage(src);
  if (kind === "blog-card") return blogCardImage(src);
  return framedImage(src, displayWidth);
}

/** Resized storefront photo. The slate box behind it is the placeholder; dimensions stay on the element. */
export function OptimizedPhoto({
  src,
  alt,
  className,
  width,
  height,
  displayWidth = 240,
  priority = false,
  kind = "frame",
  onFail,
}: OptimizedPhotoProps) {
  const [useOriginal, setUseOriginal] = useState(false);
  const sized = useOriginal ? { src } : attrsFor(src, kind, displayWidth);

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sized.src}
      srcSet={useOriginal ? undefined : sized.srcSet}
      sizes={useOriginal ? undefined : sized.sizes}
      data-original={src}
      alt={alt}
      width={width}
      height={height}
      className={className}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onError={(event) => {
        if (fallbackImageElement(event.currentTarget)) return;
        if (!useOriginal) {
          setUseOriginal(true);
          return;
        }
        onFail?.();
      }}
    />
  );
}
