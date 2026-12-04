"use client";

import { useEffect, useMemo, useState } from "react";
import { resolveImageUrl } from "@/lib/images";
import { site } from "@/lib/site";
import { fallbackImageElement, listingCardImage } from "@/lib/storefront-image";

const ROTATE_MS = 3000;
const MAX_FRAMES = 4;
/** Vendor thumbs stay near 100px. Real catalog photos in this shop are often ~240px. */
const TINY_DELIVERED_EDGE_PX = 160;

/**
 * Shows one product photo on a card, then rotates.
 * The first frame is the only request until the card is on screen and, when
 * `loadWhenVisible` is set, until the shopper shows intent. The following frame
 * is requested then — the rest of the gallery stays unloaded.
 * A delivered bitmap under 160px is a vendor thumbnail (often 100px) and is
 * skipped. Catalog photos around 240px stay — the optimizer does not upscale,
 * so their natural size is the source size, not a sharp-photo cutoff of 250px.
 */
export function ProductImageRotator({
  images,
  alt,
  className = "",
  /** Stable seed so neighboring cards don't all flip at the same time. */
  staggerKey = "",
  /** First image eager only for above-the-fold cards; listing grids should stay lazy. */
  priority = false,
  /**
   * Homepage rows and listing grids pass true so extra gallery frames stay
   * unloaded until the shopper shows intent. The first frame stays in place.
   */
  loadWhenVisible = false,
  /** Set when the shopper hovers, focuses, or presses the card. */
  galleryEngaged = false,
}: {
  images: string[];
  alt: string;
  className?: string;
  staggerKey?: string;
  priority?: boolean;
  loadWhenVisible?: boolean;
  galleryEngaged?: boolean;
}) {
  const resolved = useMemo(
    () => [...new Set(images.map(resolveImageUrl).filter(Boolean))].slice(0, MAX_FRAMES),
    [images]
  );
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [root, setRoot] = useState<HTMLDivElement | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const galleryReady = !loadWhenVisible || galleryEngaged;
  const holdExtras = loadWhenVisible && !galleryReady;

  const candidates = useMemo(() => {
    const kept = resolved.filter((url) => !skipped.includes(url));
    return kept.length > 0 ? kept : resolved;
  }, [resolved, skipped]);

  const safeIndex = candidates.length === 0 ? 0 : index % candidates.length;
  const current = candidates[safeIndex] ?? "";
  const upcoming =
    !holdExtras && visible && candidates.length > 1
      ? candidates[(safeIndex + 1) % candidates.length]
      : "";
  const frames = current ? (upcoming && upcoming !== current ? [current, upcoming] : [current]) : [];

  useEffect(() => {
    setIndex(0);
    setSkipped([]);
  }, [resolved]);

  useEffect(() => {
    if (!root) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(Boolean(entry?.isIntersecting));
      },
      { rootMargin: "80px", threshold: 0.15 }
    );
    io.observe(root);
    return () => io.disconnect();
  }, [root]);

  useEffect(() => {
    if (holdExtras || !visible || paused || candidates.length <= 1) return;

    let hash = 0;
    for (let i = 0; i < staggerKey.length; i++) hash = (hash + staggerKey.charCodeAt(i) * (i + 1)) % 900;
    const delay = ROTATE_MS + hash;

    const id = window.setInterval(() => {
      setIndex((i) => (i + 1) % candidates.length);
    }, delay);
    return () => window.clearInterval(id);
  }, [holdExtras, visible, paused, candidates.length, staggerKey]);

  function noteDisplayedSize(url: string, width: number, height: number) {
    const edge = width > 0 && height > 0 ? Math.min(width, height) : 0;
    if (edge <= 0 || edge >= TINY_DELIVERED_EDGE_PX) return;
    setSkipped((prev) => {
      if (prev.includes(url)) return prev;
      if (prev.length + 1 >= resolved.length) return prev;
      return [...prev, url];
    });
  }

  if (resolved.length === 0) {
    return (
      <div className={`flex items-center justify-center bg-white ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={site.logoSrc} alt={site.name} className="h-2/3 w-2/3 object-contain p-4" />
      </div>
    );
  }

  return (
    <div
      ref={setRoot}
      className={`relative overflow-hidden bg-slate-50 ${className}`}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      {frames.map((src) => {
        const sized = listingCardImage(src);
        const lead = priority && src === resolved[0];
        const active = src === current;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={src}
            src={sized.src}
            srcSet={sized.srcSet}
            sizes={sized.sizes}
            data-original={src}
            alt={active ? alt : ""}
            aria-hidden={!active}
            className={`absolute inset-0 h-full w-full object-cover object-center bg-slate-50 transition-opacity duration-500 ease-out ${
              active ? "opacity-100" : "opacity-0"
            }`}
            loading={lead ? "eager" : "lazy"}
            fetchPriority={lead ? "high" : active ? "auto" : "low"}
            decoding="async"
            width={640}
            height={640}
            onLoad={(event) => {
              const img = event.currentTarget;
              noteDisplayedSize(src, img.naturalWidth, img.naturalHeight);
            }}
            onError={(event) => {
              const img = event.currentTarget;
              if (fallbackImageElement(img)) return;
              const next = candidates.find((url) => url !== src);
              if (next) {
                const replacement = listingCardImage(next);
                img.dataset.original = next;
                img.dataset.fellBack = "";
                img.srcset = replacement.srcSet ?? "";
                img.src = replacement.src;
                return;
              }
              img.remove();
            }}
          />
        );
      })}
      {!holdExtras && candidates.length > 1 && (
        <div className="absolute bottom-2 left-1/2 z-[1] flex -translate-x-1/2 gap-1" aria-hidden>
          {candidates.map((url, i) => (
            <span
              key={url}
              className={`h-1.5 w-1.5 rounded-full transition-colors ${
                i === safeIndex ? "bg-white" : "bg-white/50"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}
