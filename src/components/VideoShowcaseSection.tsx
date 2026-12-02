import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../context/StoreContext';
import { isSafeMediaUrl } from '../lib/validation';
import { MediaSlotVisual } from './MediaSlotVisual';

export const VideoShowcaseSection: React.FC = () => {
  const { media, storefront } = useStore();

  const safeIdx = Math.max(0, Math.min(3, Number(media.videoShowcaseIndex) || 0));
  // Reuses the exact selected Hero Video record (1 of 4)
  const selectedVideo = media.heroVideos[safeIdx] || media.heroVideos[0];
  const hasVideo = isSafeMediaUrl(selectedVideo?.url);

  return (
    <section className="w-full py-10 sm:py-14 bg-[#F5E3D8] border-t border-[#263D2B]/15">
      <div className="max-w-5xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-xl mx-auto mb-6 sm:mb-8">
          <h2 className="font-serif text-2xl sm:text-3xl font-medium text-[#263D2B]">
            {storefront.videoShowcaseHeading}
          </h2>
          <p className="mt-2 text-sm text-[#263D2B]/80 leading-relaxed">
            {storefront.videoShowcaseDescription}
          </p>
        </div>

        <div className="mx-auto rounded-xl overflow-hidden border border-[#263D2B]/20 bg-[#263D2B] shadow-xs">
          <div className="relative aspect-video max-h-[460px] w-full bg-[#263D2B]">
            {hasVideo && selectedVideo ? (
              <video
                src={selectedVideo.url}
                poster={isSafeMediaUrl(selectedVideo.posterUrl) ? selectedVideo.posterUrl : undefined}
                controls
                muted
                playsInline
                preload="metadata"
                className="w-full h-full object-cover"
              />
            ) : (
              <MediaSlotVisual
                alt={selectedVideo?.title || 'Divine Organics Video Showcase'}
                title={`${selectedVideo?.productLabel || 'Featured'} — Video Showcase`}
                subtitle="Linked directly to Hero Video slot (configurable in Admin → Media Slots)"
                slotTag={selectedVideo?.id || 'HERO-VID-01'}
                variant="hero"
                className="w-full h-full"
              />
            )}
          </div>

          {/* Forest Green Video Information Area Underneath Video */}
          <div className="bg-[#263D2B] text-[#F5E3D8] px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-[#F5E3D8]/10">
            <div>
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#F5E3D8]/70">
                Featured Harvest Film · {selectedVideo?.productLabel || 'Divine Organics'}
              </p>
              <h3 className="font-serif text-lg text-[#F5E3D8] mt-0.5">
                {selectedVideo?.title || 'DIVINE ORGANICS Harvest Craft'}
              </h3>
            </div>
            <Link
              to="/products"
              className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#A66A3F] hover:bg-[#8C5630] text-[#F5E3D8] text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Shop Collection
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};
