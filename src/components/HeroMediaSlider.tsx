import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Image as ImageIcon } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { isSafeMediaUrl } from '../lib/validation';
import { MediaSlotVisual } from './MediaSlotVisual';

interface HeroSlide {
  id: string;
  kind: 'video' | 'image';
  indexLabel: string;
  title: string;
  subtitle: string;
  url: string;
  posterUrl?: string;
}

export const HeroMediaSlider: React.FC = () => {
  const { media, storefront } = useStore();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const touchStartX = useRef<number | null>(null);

  // STRICT sequence: EXACTLY 4 Videos followed by 4 Images (Total: 8 items)
  // Video 1 -> Video 2 -> Video 3 -> Video 4 -> Image 1 -> Image 2 -> Image 3 -> Image 4 -> repeat
  const slides: HeroSlide[] = useMemo(() => {
    const videoSlides: HeroSlide[] = media.heroVideos.slice(0, 4).map((v, i) => ({
      id: v.id || `HERO-VID-0${i + 1}`,
      kind: 'video',
      indexLabel: `Video ${i + 1} of 4 · ${v.productLabel}`,
      title: v.title || v.productLabel,
      subtitle: 'Upload hero video via Admin → Media Slots',
      url: v.url || '',
      posterUrl: v.posterUrl,
    }));

    const imageSlides: HeroSlide[] = media.heroImages.slice(0, 4).map((img, i) => ({
      id: img.id || `HERO-IMG-0${i + 1}`,
      kind: 'image',
      indexLabel: `Image ${i + 1} of 4`,
      title: img.title || `Divine Organics Visual ${i + 1}`,
      subtitle: 'Upload hero image via Admin → Media Slots',
      url: img.url || '',
    }));

    return [...videoSlides, ...imageSlides];
  }, [media.heroVideos, media.heroImages]);

  const durationMs = Math.max(2500, Math.min(10000, Number(media.heroSlideDurationMs) || 4200));

  useEffect(() => {
    if (activeIndex >= slides.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, slides.length]);

  useEffect(() => {
    if (isPaused || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, durationMs);
    return () => window.clearInterval(timer);
  }, [isPaused, durationMs, slides.length]);

  const goPrev = () => setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % slides.length);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    if (Math.abs(delta) > 40) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  const currentSlide = slides[activeIndex] || slides[0];

  return (
    <section aria-label="Featured showcase" className="w-full bg-[#F5E3D8]">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-6">
        <div
          className="rounded-xl overflow-hidden border border-[#263D2B]/20 bg-[#263D2B] shadow-xs"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => setIsPaused(false)}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {/* Undistorted Media Viewport — Zero heavy color tint overlays over original product videos/images */}
          <div className="relative w-full aspect-[16/10] sm:aspect-[16/9] max-h-[540px] bg-[#263D2B]">
            {slides.map((slide, idx) => {
              const isActive = idx === activeIndex;
              const hasRealMedia = isSafeMediaUrl(slide.url);

              return (
                <div
                  key={slide.id}
                  aria-hidden={!isActive}
                  className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                    isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
                  }`}
                >
                  {slide.kind === 'video' && hasRealMedia ? (
                    <video
                      src={slide.url}
                      poster={isSafeMediaUrl(slide.posterUrl) ? slide.posterUrl : undefined}
                      autoPlay={isActive}
                      muted
                      loop
                      playsInline
                      preload={isActive ? 'metadata' : 'none'}
                      className="w-full h-full object-cover"
                    />
                  ) : slide.kind === 'image' && hasRealMedia ? (
                    <img
                      src={slide.url}
                      alt={slide.title}
                      loading={idx === 0 ? 'eager' : 'lazy'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <MediaSlotVisual
                      alt={slide.title}
                      title={slide.title}
                      subtitle={slide.subtitle}
                      slotTag={slide.indexLabel}
                      variant="hero"
                      className="w-full h-full"
                    />
                  )}
                </div>
              );
            })}

            {/* Nut Brown Navigation Arrows */}
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous slide"
              className="absolute left-2.5 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] flex items-center justify-center transition-colors shadow-sm"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={goNext}
              aria-label="Next slide"
              className="absolute right-2.5 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] flex items-center justify-center transition-colors shadow-sm"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Forest Green Information Bar underneath Hero Video / Image */}
          <div className="bg-[#263D2B] text-[#F5E3D8] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#F5E3D8]/10">
            <div className="flex items-center gap-2.5 min-w-0">
              {currentSlide?.kind === 'video' ? (
                <Film className="w-4 h-4 text-[#A66A3F] shrink-0" />
              ) : (
                <ImageIcon className="w-4 h-4 text-[#A66A3F] shrink-0" />
              )}
              <span className="text-xs sm:text-sm font-medium text-[#F5E3D8] truncate">
                {currentSlide?.title}
              </span>
              <span className="hidden sm:inline text-xs text-[#F5E3D8]/70 font-mono">
                · {String(activeIndex + 1).padStart(2, '0')} / {slides.length}
              </span>
            </div>

            {/* 8 Slide Indicators: 4 Videos + 4 Images */}
            <div className="flex items-center gap-1.5">
              {slides.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`Go to slide ${idx + 1}: ${s.title}`}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    idx === activeIndex
                      ? 'w-7 bg-[#A66A3F]'
                      : idx < 4
                        ? 'w-2.5 bg-[#F5E3D8]/55 hover:bg-[#F5E3D8]'
                        : 'w-2 bg-[#F5E3D8]/30 hover:bg-[#F5E3D8]/75'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Section 04 Hero Text: Small editorial heading + 2–3 concise lines on Cream (#F5E3D8) */}
        <div className="max-w-2xl mx-auto text-center py-7 sm:py-9 px-2">
          <h1 className="font-serif text-2xl sm:text-3xl font-medium text-[#263D2B] tracking-tight">
            {storefront.heroHeading}
          </h1>
          <p className="mt-2.5 text-sm sm:text-[15px] text-[#263D2B]/80 leading-relaxed">
            {storefront.heroDescription}
          </p>
        </div>
      </div>
    </section>
  );
};
