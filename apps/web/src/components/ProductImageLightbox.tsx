"use client";

import { fallbackImageElement, galleryThumbImage } from "@/lib/storefront-image";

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

export function ProductImageLightbox({
  images,
  selected,
  alt,
  zoomSrc,
  current,
  onClose,
  onSelect,
  onPrev,
  onNext,
}: {
  images: string[];
  selected: number;
  alt: string;
  zoomSrc: string;
  current: string;
  onClose: () => void;
  onSelect: (index: number) => void;
  onPrev: () => void;
  onNext: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[100] bg-black/92 flex flex-col items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Product image zoom"
    >
      <button
        type="button"
        aria-label="Close zoom"
        onClick={onClose}
        className="absolute top-4 right-4 text-white/80 hover:text-white text-3xl leading-none z-10"
      >
        ×
      </button>

      {images.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Previous image"
            onClick={onPrev}
            className="absolute left-3 md:left-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white text-2xl hover:bg-white/25"
          >
            ‹
          </button>
          <button
            type="button"
            aria-label="Next image"
            onClick={onNext}
            className="absolute right-3 md:right-6 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/15 text-white text-2xl hover:bg-white/25"
          >
            ›
          </button>
        </>
      )}

      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={zoomSrc}
        data-original={current}
        alt={alt}
        className="max-w-full max-h-[85vh] object-contain"
        onClick={(e) => e.stopPropagation()}
        onError={(event) => {
          fallbackImageElement(event.currentTarget);
        }}
      />

      {images.length > 1 && (
        <div className="mt-4 flex gap-2 overflow-x-auto max-w-full px-2">
          {images.map((src, i) => (
            <button
              key={`lb-${src}-${i}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(i);
              }}
              className={`shrink-0 w-14 h-14 rounded overflow-hidden border-2 ${
                i === selected ? "border-white" : "border-white/30 opacity-70"
              }`}
            >
              <ThumbImage src={src} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
