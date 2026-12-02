import React, { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MediaSlotVisual } from './MediaSlotVisual';

export const CircularCategoryCarousel: React.FC = () => {
  const { categories } = useStore();
  const scrollRef = useRef<HTMLDivElement>(null);

  const activeCategories = categories.filter((c) => c.active);
  if (activeCategories.length === 0) return null;

  const scrollByAmount = (dir: -1 | 1) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: dir * 280, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="Browse categories"
      className="w-full bg-[#F5E3D8] border-b border-[#263D2B]/15"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3.5 sm:py-4 relative">
        {/* Desktop subtle arrows */}
        <button
          type="button"
          onClick={() => scrollByAmount(-1)}
          aria-label="Scroll categories left"
          className="hidden md:flex absolute left-1.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 items-center justify-center rounded-full bg-[#A66A3F] text-[#F5E3D8] hover:bg-[#8C5630] transition-colors shadow-xs"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div
          ref={scrollRef}
          className="flex items-start gap-3 sm:gap-5 md:gap-7 overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-smooth md:px-6"
        >
          {activeCategories.map((cat) => (
            <Link
              key={cat.id}
              to={`/categories/${cat.slug}`}
              className="group snap-start flex flex-col items-center shrink-0 w-[68px] sm:w-[82px] md:w-[92px] text-center focus-visible:outline-2 focus-visible:outline-[#A66A3F] rounded-lg"
            >
              <div className="w-[58px] h-[58px] sm:w-[68px] sm:h-[68px] md:w-[74px] md:h-[74px] rounded-full p-[3px] bg-[#ECD4C5] border border-[#263D2B]/25 group-hover:border-[#A66A3F] transition-colors duration-200 overflow-hidden">
                <MediaSlotVisual
                  src={cat.iconUrl || cat.imageUrl}
                  alt={cat.name}
                  title={cat.name}
                  variant="circle"
                  className="w-full h-full rounded-full"
                  imgClassName="w-full h-full object-cover rounded-full group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <span className="mt-1.5 text-[11px] sm:text-xs font-medium text-[#263D2B] group-hover:text-[#A66A3F] leading-tight line-clamp-2 transition-colors">
                {cat.name}
              </span>
            </Link>
          ))}
        </div>

        <button
          type="button"
          onClick={() => scrollByAmount(1)}
          aria-label="Scroll categories right"
          className="hidden md:flex absolute right-1.5 top-1/2 -translate-y-1/2 z-10 w-8 h-8 items-center justify-center rounded-full bg-[#A66A3F] text-[#F5E3D8] hover:bg-[#8C5630] transition-colors shadow-xs"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
};
