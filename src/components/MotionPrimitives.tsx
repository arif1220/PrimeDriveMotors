import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Crisp vector Telegram paper-plane icon (zero external asset dependency). */
export const TelegramIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z" />
  </svg>
);

type RevealDirection = 'up' | 'left' | 'right' | 'zoom';

interface ScrollRevealProps {
  children: React.ReactNode;
  direction?: RevealDirection;
  delayMs?: number;
  className?: string;
}

const DIRECTION_CLASS: Record<RevealDirection, string> = {
  up: 'reveal-hidden-up',
  left: 'reveal-hidden-left',
  right: 'reveal-hidden-right',
  zoom: 'reveal-hidden-zoom',
};

/** IntersectionObserver scroll-reveal primitive using compositor-only transform/opacity. */
export const ScrollReveal: React.FC<ScrollRevealProps> = ({
  children,
  direction = 'up',
  delayMs = 0,
  className = '',
}) => {
  const ref = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.1, rootMargin: '0px 0px -32px 0px' },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      className={`reveal-base ${visible ? 'reveal-visible' : DIRECTION_CLASS[direction]} ${className}`}
    >
      {children}
    </div>
  );
};

interface HorizontalSlideCarouselProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  keyExtractor: (item: T, index: number) => string;
  autoPlayMs?: number;
  ariaLabel: string;
  desktopCols?: 3 | 2;
}

/**
 * Smooth responsive horizontal slide carousel with auto-advance, hover-pause,
 * touch swipe, arrow controls, and animated progress dots.
 */
export function HorizontalSlideCarousel<T>({
  items,
  renderItem,
  keyExtractor,
  autoPlayMs = 4800,
  ariaLabel,
  desktopCols = 3,
}: HorizontalSlideCarouselProps<T>) {
  const [perView, setPerView] = useState<number>(desktopCols);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    const compute = () => {
      if (window.innerWidth >= 1024) setPerView(desktopCols);
      else if (window.innerWidth >= 768) setPerView(2);
      else setPerView(1);
    };
    compute();
    window.addEventListener('resize', compute);
    return () => window.removeEventListener('resize', compute);
  }, [desktopCols]);

  const maxIndex = Math.max(0, items.length - perView);
  const safeIndex = Math.min(index, maxIndex);

  useEffect(() => {
    if (paused || maxIndex <= 0 || autoPlayMs <= 0) return;
    const id = window.setInterval(() => {
      setIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));
    }, autoPlayMs);
    return () => window.clearInterval(id);
  }, [paused, maxIndex, autoPlayMs]);

  const goPrev = () => setIndex((prev) => (prev <= 0 ? maxIndex : prev - 1));
  const goNext = () => setIndex((prev) => (prev >= maxIndex ? 0 : prev + 1));

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    setPaused(true);
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    const start = touchStartX.current;
    const end = e.changedTouches[0]?.clientX ?? null;
    touchStartX.current = null;
    if (start !== null && end !== null) {
      const delta = end - start;
      if (delta > 50) goPrev();
      else if (delta < -50) goNext();
    }
    setPaused(false);
  };

  const cardWidthPct = 100 / perView;
  const translatePct = -(safeIndex * cardWidthPct);
  const totalStops = maxIndex + 1;

  return (
    <div
      className="relative"
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="overflow-hidden -mx-3 py-2">
        <div
          className="flex transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform"
          style={{ transform: `translate3d(${translatePct}%, 0, 0)` }}
        >
          {items.map((item, i) => (
            <div
              key={keyExtractor(item, i)}
              className="shrink-0 px-3 flex flex-col"
              style={{ width: `${cardWidthPct}%` }}
            >
              <div className="flex-1 flex flex-col">{renderItem(item, i)}</div>
            </div>
          ))}
        </div>
      </div>

      {totalStops > 1 ? (
        <div className="mt-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2" role="tablist" aria-label={`${ariaLabel} slides`}>
            {Array.from({ length: totalStops }).map((_, stopIdx) => {
              const active = stopIdx === safeIndex;
              return (
                <button
                  key={stopIdx}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Show slide ${stopIdx + 1} of ${totalStops}`}
                  onClick={() => setIndex(stopIdx)}
                  className={`relative h-2 rounded-full overflow-hidden transition-all duration-300 cursor-pointer ${
                    active ? 'w-10 bg-slate-200' : 'w-2 bg-slate-300 hover:bg-amber-400'
                  }`}
                >
                  {active ? (
                    <span
                      key={`${stopIdx}-${paused ? 'p' : 'r'}`}
                      style={{ '--slide-duration': `${autoPlayMs}ms` } as React.CSSProperties}
                      className={`absolute inset-0 bg-amber-500 slide-progress-fill ${
                        paused ? 'slide-progress-paused' : ''
                      }`}
                    />
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={goPrev}
              aria-label={`Previous ${ariaLabel}`}
              className="w-10 h-10 rounded-full border border-slate-300 bg-white text-[#0A0F1A] hover:border-amber-500 hover:bg-[#0A0F1A] hover:text-amber-400 flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label={`Next ${ariaLabel}`}
              className="w-10 h-10 rounded-full border border-slate-300 bg-white text-[#0A0F1A] hover:border-amber-500 hover:bg-[#0A0F1A] hover:text-amber-400 flex items-center justify-center transition-all duration-200 cursor-pointer active:scale-95"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
