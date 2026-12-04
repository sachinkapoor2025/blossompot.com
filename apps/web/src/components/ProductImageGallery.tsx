"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveImageUrls } from "@/lib/images";
import { site } from "@/lib/site";
import {
  fallbackImageElement,
  galleryMainImage,
  galleryThumbImage,
  galleryZoomImage,
} from "@/lib/storefront-image";

interface ProductImageGalleryProps {
  images: string[];
  alt: string;
}

/** Vendor thumbs stay near 100px. The optimizer does not upscale, so a ~240px catalog photo must stay. */
const TINY_DELIVERED_EDGE_PX = 160;
const ZOOM_LEVEL = 2.5;
const LENS_RATIO = 0.38;
const ZOOM_PANEL_SIZE = 160;

const ProductImageLightbox = dynamic(
  () => import("./ProductImageLightbox").then((mod) => mod.ProductImageLightbox),
  { ssr: false }
);

type ImageBounds = {
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
};

type LensState = {
  left: number;
  top: number;
  width: number;
  height: number;
  bgX: number;
  bgY: number;
};

function getObjectContainBounds(cw: number, ch: number, nw: number, nh: number): ImageBounds | null {
  if (!nw || !nh || !cw || !ch) return null;
  const scale = Math.min(cw / nw, ch / nh);
  const width = nw * scale;
  const height = nh * scale;
  return {
    offsetX: (cw - width) / 2,
    offsetY: (ch - height) / 2,
    width,
    height,
  };
}

function ThumbImage({ src }: { src: string }) {
  const sized = galleryThumbImage(src);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sized.src}
      srcSet={sized.srcSet}
      sizes={sized.sizes}
      data-original={src}
      alt=""
      width={72}
      height={72}
      className="h-full w-full object-cover bg-slate-50"
      loading="lazy"
      decoding="async"
      fetchPriority="auto"
      onError={(event) => {
        fallbackImageElement(event.currentTarget);
      }}
    />
  );
}

function useDesktopHoverZoom() {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const update = () => setIsDesktop(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

export function ProductImageGallery({ images, alt }: ProductImageGalleryProps) {
  const [selected, setSelected] = useState(0);
  const [lightbox, setLightbox] = useState(false);
  const [isHovering, setIsHovering] = useState(false);
  const [lens, setLens] = useState<LensState | null>(null);
  const [imageBounds, setImageBounds] = useState<ImageBounds | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [paintedSrc, setPaintedSrc] = useState("");

  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const isDesktop = useDesktopHoverZoom();

  const resolved = useMemo(() => resolveImageUrls(images).slice(0, 4), [images]);
  const imgs = useMemo(() => {
    const kept = resolved.filter((url) => !skipped.includes(url));
    return kept.length > 0 ? kept : resolved;
  }, [resolved, skipped]);
  const current = imgs[selected] ?? imgs[0] ?? "";

  useEffect(() => {
    setSkipped([]);
    setSelected(0);
    setPaintedSrc("");
  }, [resolved]);

  useEffect(() => {
    if (selected > 0 && selected >= imgs.length) setSelected(0);
  }, [imgs.length, selected]);

  const updateBounds = useCallback(() => {
    const container = containerRef.current;
    const img = imgRef.current;
    if (!container || !img) return null;
    return getObjectContainBounds(container.clientWidth, container.clientHeight, img.naturalWidth, img.naturalHeight);
  }, []);

  const clearZoom = useCallback(() => {
    setIsHovering(false);
    setLens(null);
  }, []);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!isDesktop) return;

      const container = containerRef.current;
      const img = imgRef.current;
      if (!container || !img?.naturalWidth) return;

      const bounds = updateBounds();
      if (!bounds) return;
      setImageBounds(bounds);

      const rect = container.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      const relX = x - bounds.offsetX;
      const relY = y - bounds.offsetY;

      if (relX < 0 || relY < 0 || relX > bounds.width || relY > bounds.height) {
        setLens(null);
        return;
      }

      const lensW = bounds.width * LENS_RATIO;
      const lensH = bounds.height * LENS_RATIO;

      let left = x - lensW / 2;
      let top = y - lensH / 2;
      left = Math.max(bounds.offsetX, Math.min(left, bounds.offsetX + bounds.width - lensW));
      top = Math.max(bounds.offsetY, Math.min(top, bounds.offsetY + bounds.height - lensH));

      const relCenterX = left - bounds.offsetX + lensW / 2;
      const relCenterY = top - bounds.offsetY + lensH / 2;

      setLens({
        left,
        top,
        width: lensW,
        height: lensH,
        bgX: -(relCenterX * ZOOM_LEVEL - ZOOM_PANEL_SIZE / 2),
        bgY: -(relCenterY * ZOOM_LEVEL - ZOOM_PANEL_SIZE / 2),
      });
    },
    [isDesktop, updateBounds]
  );

  const goPrev = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setSelected((i) => (i <= 0 ? imgs.length - 1 : i - 1));
    },
    [imgs.length]
  );

  const goNext = useCallback(
    (e?: React.MouseEvent) => {
      e?.stopPropagation();
      setSelected((i) => (i >= imgs.length - 1 ? 0 : i + 1));
    },
    [imgs.length]
  );

  useEffect(() => {
    if (!isDesktop) clearZoom();
  }, [isDesktop, clearZoom]);

  useEffect(() => {
    clearZoom();
    setImageBounds(null);
    setPaintedSrc("");
  }, [current, clearZoom]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(false);
      if (e.key === "ArrowRight") goNext();
      if (e.key === "ArrowLeft") goPrev();
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [lightbox, goNext, goPrev]);

  if (!current) {
    return (
      <div className="aspect-square bg-white rounded-xl flex items-center justify-center border border-slate-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={site.logoSrc} alt={site.name} className="h-2/3 w-2/3 object-contain p-6" />
      </div>
    );
  }

  const showZoom = isDesktop && isHovering && lens && imageBounds;
  const main = galleryMainImage(current);
  const zoomSrc = galleryZoomImage(current);

  return (
    <>
      <div className="space-y-3">
        <div
          ref={containerRef}
          className="relative aspect-square bg-slate-50 rounded-xl overflow-hidden border border-slate-100 cursor-zoom-in md:cursor-crosshair group"
          onClick={() => setLightbox(true)}
          onMouseEnter={() => isDesktop && setIsHovering(true)}
          onMouseLeave={clearZoom}
          onMouseMove={handleMouseMove}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => e.key === "Enter" && setLightbox(true)}
          aria-label="Open image zoom"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={main.src}
            srcSet={main.srcSet}
            sizes={main.sizes}
            data-original={current}
            alt={`${alt} — image ${selected + 1} of ${imgs.length}`}
            width={1080}
            height={1080}
            loading="eager"
            fetchPriority={selected === 0 ? "high" : "auto"}
            decoding="async"
            onLoad={(event) => {
              const img = event.currentTarget;
              setPaintedSrc(img.currentSrc || img.src);
              setImageBounds(updateBounds());
              const edge = Math.min(img.naturalWidth, img.naturalHeight);
              if (edge > 0 && edge < TINY_DELIVERED_EDGE_PX && resolved.length - skipped.length > 1) {
                setSkipped((prev) => (prev.includes(current) ? prev : [...prev, current]));
              }
            }}
            onError={(event) => {
              const img = event.currentTarget;
              if (fallbackImageElement(img)) return;
              img.src = site.logoSrc;
            }}
            className="w-full h-full object-contain p-2 transition-transform duration-200 group-hover:scale-[1.02] md:group-hover:scale-100 select-none"
            draggable={false}
          />

          {showZoom && (
            <>
              <div
                className="absolute z-[2] border-2 border-dashed border-nav bg-nav/5 pointer-events-none hidden md:block"
                style={{
                  left: lens.left,
                  top: lens.top,
                  width: lens.width,
                  height: lens.height,
                }}
                aria-hidden
              />
              <div
                className="absolute bottom-3 right-3 z-[3] hidden md:block rounded-lg border-2 border-slate-200 bg-white shadow-lg overflow-hidden pointer-events-none"
                style={{
                  width: ZOOM_PANEL_SIZE,
                  height: ZOOM_PANEL_SIZE,
                  backgroundImage: paintedSrc ? `url(${JSON.stringify(paintedSrc)})` : undefined,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${imageBounds.width * ZOOM_LEVEL}px ${imageBounds.height * ZOOM_LEVEL}px`,
                  backgroundPosition: `${lens.bgX}px ${lens.bgY}px`,
                }}
                aria-hidden
              />
            </>
          )}

          {imgs.length > 1 && (
            <>
              <button
                type="button"
                aria-label="Previous image"
                onClick={goPrev}
                className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 shadow-md text-primary font-bold hover:bg-white opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity z-[4]"
              >
                ‹
              </button>
              <button
                type="button"
                aria-label="Next image"
                onClick={goNext}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/95 shadow-md text-primary font-bold hover:bg-white opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity z-[4]"
              >
                ›
              </button>
              <span className="absolute bottom-3 left-1/2 -translate-x-1/2 text-xs bg-black/55 text-white px-2.5 py-1 rounded-full z-[4]">
                {selected + 1} / {imgs.length}
              </span>
            </>
          )}

          <span className="absolute bottom-3 right-3 text-[11px] bg-white/90 text-slate-600 px-2 py-0.5 rounded shadow-sm md:hidden">
            Tap to zoom
          </span>
        </div>

        {imgs.length > 1 && (
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
            {imgs.map((src, i) => (
              <button
                key={`${src}-${i}`}
                type="button"
                aria-label={`View image ${i + 1}`}
                aria-current={i === selected ? "true" : undefined}
                onClick={() => setSelected(i)}
                className={`shrink-0 w-[4.5rem] h-[4.5rem] rounded-lg overflow-hidden border-2 transition ${
                  i === selected ? "border-nav ring-2 ring-nav/20" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <ThumbImage src={src} />
              </button>
            ))}
          </div>
        )}
      </div>

      {lightbox ? (
        <ProductImageLightbox
          images={imgs}
          selected={selected}
          alt={alt}
          zoomSrc={zoomSrc}
          current={current}
          onClose={() => setLightbox(false)}
          onSelect={setSelected}
          onPrev={goPrev}
          onNext={goNext}
        />
      ) : null}
    </>
  );
}
