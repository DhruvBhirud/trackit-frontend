"use client";

import { ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

interface HorizontalCarouselProps {
  children: ReactNode;
  className?: string;
  fadeColorClass?: string;
}

export function HorizontalCarousel({
  children,
  className = "gap-3",
  fadeColorClass = "from-slate-900",
}: HorizontalCarouselProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  const syncScrollState = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanPrev(el.scrollLeft > 4);
    setCanNext(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(syncScrollState);
    const resizeObs = new ResizeObserver(syncScrollState);
    resizeObs.observe(el);
    if (el.firstElementChild) {
      resizeObs.observe(el.firstElementChild);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObs.disconnect();
    };
  }, [syncScrollState, children]);

  function scrollByPage(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.78));
    el.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <div className="group/carousel relative">
      <div
        ref={scrollerRef}
        onScroll={syncScrollState}
        className={`no-scrollbar flex snap-x snap-proximity overflow-x-auto scroll-smooth pb-1 ${className}`}
      >
        {children}
      </div>

      {/* Subtle edge fades when overflow exists */}
      {canPrev && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r ${fadeColorClass} to-transparent`}
        />
      )}
      {canNext && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l ${fadeColorClass} to-transparent`}
        />
      )}

      {/* Floating glass navigation arrows */}
      {canPrev && (
        <button
          type="button"
          onClick={() => scrollByPage(-1)}
          aria-label="Scroll left"
          className="absolute left-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-700/80 bg-slate-950/85 text-slate-100 shadow-lg backdrop-blur-md transition hover:border-indigo-400/70 hover:bg-indigo-600 hover:text-white sm:opacity-0 sm:group-hover/carousel:opacity-100 focus:opacity-100"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}
      {canNext && (
        <button
          type="button"
          onClick={() => scrollByPage(1)}
          aria-label="Scroll right"
          className="absolute right-2 top-1/2 z-10 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-slate-700/80 bg-slate-950/85 text-slate-100 shadow-lg backdrop-blur-md transition hover:border-indigo-400/70 hover:bg-indigo-600 hover:text-white sm:opacity-0 sm:group-hover/carousel:opacity-100 focus:opacity-100"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
