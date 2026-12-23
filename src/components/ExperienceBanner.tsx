import { ArrowRight, Clock3, Gift, ShieldCheck } from 'lucide-react';
import { HOW_IT_WORKS_STEPS, KITCHEN_STANDARDS } from '../data/restaurantData';
import { useScrollReveal } from '../hooks/useScrollReveal';

interface ExperienceBannerProps {
  onCreateAccountClick: () => void;
}

const STANDARD_ICONS = [ShieldCheck, Clock3, Gift];

export function ExperienceBanner({ onCreateAccountClick }: ExperienceBannerProps) {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  return (
    <section
      id="how-it-works"
      ref={ref}
      className={`scroll-mt-16 bg-[#1C1917] dark:bg-[#191614] dark:border-y dark:border-white/10 text-[#FAF8F5] py-20 sm:py-24 lg:py-28 reveal-section ${
        isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Row: Heading + Primary Contrast CTA */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-end">
          <div className="lg:col-span-8">
            <p className="text-sm font-semibold text-[#EA580C] tracking-wide">
              How It Works &amp; Why Choose Us
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-display)] text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-[1.12] text-[#FAF8F5]">
              An open kitchen you can track live—from hearth ember to front door.
            </h2>
            <p className="mt-4 text-base sm:text-lg text-[#FAF8F5]/75 leading-relaxed max-w-2xl tracking-[0.01em]">
              Strict Grade A+ food safety, minute-by-minute kitchen updates, and free
              member rewards make dining in or ordering home effortless every single evening.
            </p>
          </div>

          <div className="lg:col-span-4 lg:flex lg:justify-end">
            <button
              type="button"
              onClick={onCreateAccountClick}
              className="btn-shine inline-flex items-center justify-center gap-2.5 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white font-semibold px-7 py-4 text-base shadow-lg hover:scale-105 transition-all duration-300 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <span>Create Free Account</span>
              <ArrowRight className="w-4.5 h-4.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 3-Step Flow */}
        <div className="mt-14 pt-12 border-t border-white/10 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {HOW_IT_WORKS_STEPS.map((item) => (
            <div key={item.step} className="space-y-3">
              <span className="text-sm font-bold text-[#EA580C] tabular-nums">
                {item.step}.
              </span>
              <h3 className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#FAF8F5]">
                {item.title}
              </h3>
              <p className="text-sm sm:text-[15px] text-[#FAF8F5]/72 leading-relaxed tracking-[0.01em]">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        {/* Kitchen Hygiene, Live Updates & Member Perks Cards */}
        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-6">
          {KITCHEN_STANDARDS.map((standard, index) => {
            const Icon = STANDARD_ICONS[index];
            return (
              <div
                key={standard.label}
                className="orange-orbit-card rounded-2xl bg-white/[0.04] border border-white/10 p-6 sm:p-7 flex flex-col justify-between transition-all duration-300"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="w-10 h-10 rounded-xl bg-[#EA580C]/18 text-[#EA580C] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="text-sm font-bold text-[#4ADE80] tabular-nums">
                    {standard.metric}
                  </span>
                </div>

                <div className="mt-5">
                  <h3 className="text-lg font-bold text-[#FAF8F5] tracking-[0.01em]">
                    {standard.label}
                  </h3>
                  <p className="mt-2 text-sm text-[#FAF8F5]/72 leading-relaxed">
                    {standard.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
