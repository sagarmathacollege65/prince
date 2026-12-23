import { ArrowRight, CalendarCheck, Flame, Utensils } from 'lucide-react';
import { useState } from 'react';
import { HERO_IMAGE } from '../data/restaurantData';

interface HeroSectionProps {
  averageRating: number;
  totalReviewCount: number;
  onOpenTableBooking: () => void;
}

export function HeroSection({
  averageRating,
  totalReviewCount,
  onOpenTableBooking,
}: HeroSectionProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="top"
      className="relative pt-8 pb-16 sm:pt-12 sm:pb-20 lg:pt-16 lg:pb-24"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch gap-10 lg:gap-12">
          {/* Left Column: Editorial Headline, Subheadline, CTA & Trust Markers */}
          <div className="lg:col-span-6 flex flex-col justify-center py-2 lg:py-6">
            <p className="text-sm font-semibold text-[#15803D] dark:text-[#4ADE80] tracking-normal mb-4">
              Open-Hearth Kitchen · Delivery &amp; Table Booking
            </p>

            <h1 className="font-[family-name:var(--font-display)] text-[clamp(2.4rem,4.3vw,3.9rem)] font-bold leading-[1.08] tracking-tight text-[#1C1917] dark:text-[#FAF8F5]">
              Chef-crafted meals at your doorstep—or your table tonight.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-[#64748B] dark:text-[#A8A29E] leading-relaxed max-w-xl">
              From blistered wood-fired sourdough pies to golden saffron risotto, enjoy
              restaurant-grade dishes delivered piping hot or reserve a patio table in
              seconds with zero wait.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <a
                href="#explore-menu"
                className="btn-shine inline-flex items-center justify-center gap-2.5 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold px-7 py-3.5 text-base shadow-md hover:shadow-lg hover:scale-[1.02] transition-all duration-200 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <span>Explore Menu</span>
                <ArrowRight className="w-4.5 h-4.5" aria-hidden="true" />
              </a>

              <button
                type="button"
                onClick={onOpenTableBooking}
                data-testid="hero-book-table-btn"
                className="orange-orbit-card inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#EA580C]/75 dark:border-[#FB923C]/75 bg-white/80 dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] font-semibold px-6 py-3 text-sm sm:text-base transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <CalendarCheck className="w-4.5 h-4.5 text-[#EA580C] dark:text-[#FB923C]" aria-hidden="true" />
                <span>Book a Table</span>
              </button>
            </div>

            {/* Clean Unboxed Trust Markers */}
            <dl className="mt-10 pt-7 border-t border-[#1E293B]/10 dark:border-white/10 grid grid-cols-3 gap-4 sm:gap-6">
              <div>
                <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">Guest Rating</dt>
                <dd className="mt-1 text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                  {averageRating.toFixed(1)}★
                </dd>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] mt-0.5 tabular-nums">
                  {totalReviewCount} verified {totalReviewCount === 1 ? 'review' : 'reviews'}
                </p>
              </div>

              <div>
                <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">Express Arrival</dt>
                <dd className="mt-1 text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                  30-Min
                </dd>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] mt-0.5">Delivery guarantee</p>
              </div>

              <div>
                <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">Kitchen Sourcing</dt>
                <dd className="mt-1 text-lg sm:text-xl font-bold text-[#15803D] dark:text-[#4ADE80]">
                  100% Fresh
                </dd>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] mt-0.5">Daily local produce</p>
              </div>
            </dl>
          </div>

          {/* Right Column: High-Resolution Food Showcase + Floating Glassmorphism Cards */}
          <div className="lg:col-span-6 relative">
            <div className="relative w-full h-full min-h-[340px] sm:min-h-[430px] lg:min-h-[520px] rounded-3xl overflow-hidden shadow-xl bg-[#1C1917] dark:ring-1 dark:ring-white/10">
              {!imageError ? (
                <img
                  src={HERO_IMAGE.src}
                  alt={HERO_IMAGE.alt}
                  referrerPolicy="no-referrer"
                  onError={() => setImageError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#292524] to-[#1C1917] text-[#FAF8F5]">
                  <Utensils className="w-10 h-10 text-[#EA580C] mb-3" aria-hidden="true" />
                  <p className="font-[family-name:var(--font-display)] text-2xl font-semibold">
                    Saffron &amp; Hearth Table Spread
                  </p>
                </div>
              )}

              {/* Subtle scrims for glassmorphism card readability */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C1917]/55 via-transparent to-[#1C1917]/20"
              />

              {/* Floating Glassmorphism Card 1: Table Booked */}
              <div className="animate-float-slow absolute top-4 left-4 sm:top-6 sm:left-6 max-w-[235px] sm:max-w-[260px] rounded-2xl bg-white/95 dark:bg-[#1C1917]/95 border border-white/70 dark:border-white/15 shadow-lg px-4 py-3 text-[#1E293B] dark:text-[#FAF8F5]">
                <div className="flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-xl bg-[#15803D]/12 dark:bg-[#15803D]/25 text-[#15803D] dark:text-[#4ADE80] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <CalendarCheck className="w-4.5 h-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate tabular-nums">
                      Table Booked • 7:30 PM
                    </p>
                    <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                      Patio Window · Party of 4
                    </p>
                  </div>
                </div>
              </div>

              {/* Floating Glassmorphism Card 2: Hot & Fresh Delivery */}
              <div className="animate-float-delayed absolute bottom-4 right-4 sm:bottom-6 sm:right-6 max-w-[240px] sm:max-w-[268px] rounded-2xl bg-[#1C1917]/92 border border-white/15 shadow-lg px-4 py-3 text-[#FAF8F5]">
                <div className="flex items-center gap-3">
                  <span
                    className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <Flame className="w-4.5 h-4.5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs sm:text-sm font-bold text-[#FAF8F5] truncate tabular-nums">
                      Hot &amp; Fresh • 25 mins
                    </p>
                    <p className="text-xs text-[#FAF8F5]/75 truncate">
                      Out of the wood-fired oven
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
