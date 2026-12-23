import { ArrowRight, CalendarCheck, Truck, UtensilsCrossed } from 'lucide-react';
import { SERVICES, type ServiceOffering } from '../data/restaurantData';
import { useScrollReveal } from '../hooks/useScrollReveal';

interface ServicesSectionProps {
  onServiceAction: (service: ServiceOffering) => void;
}

function ServiceIcon({ name }: { name: ServiceOffering['iconName'] }) {
  switch (name) {
    case 'delivery':
      return <Truck className="w-5.5 h-5.5" aria-hidden="true" />;
    case 'reservation':
      return <CalendarCheck className="w-5.5 h-5.5" aria-hidden="true" />;
    case 'catering':
      return <UtensilsCrossed className="w-5.5 h-5.5" aria-hidden="true" />;
  }
}

export function ServicesSection({ onServiceAction }: ServicesSectionProps) {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();

  return (
    <section
      id="services"
      ref={ref}
      className={`scroll-mt-16 py-16 sm:py-20 lg:py-24 border-t border-[#1E293B]/8 dark:border-white/10 reveal-section ${
        isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#EA580C]">Our Services</p>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5]">
            Built for quick weeknights, lingering dinners, and full-table gatherings.
          </h2>
          <p className="mt-3 text-base text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
            Every order and booking connects directly to our live kitchen line—no middlemen,
            no guesswork, and no waiting at the host stand.
          </p>
        </div>

        <div className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {SERVICES.map((service) => (
            <article
              key={service.id}
              className="orange-orbit-card bg-white dark:bg-[#1C1917] rounded-2xl p-7 sm:p-8 shadow-sm border border-[#1E293B]/6 dark:border-white/10 hover:-translate-y-2 transition-all duration-300 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-4">
                  <span className="w-12 h-12 rounded-xl bg-[#EA580C]/10 dark:bg-[#EA580C]/18 text-[#EA580C] flex items-center justify-center shrink-0">
                    <ServiceIcon name={service.iconName} />
                  </span>
                  <span className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                    {service.number}
                  </span>
                </div>

                <h3 className="mt-6 font-[family-name:var(--font-display)] text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
                  {service.title}
                </h3>

                <p className="mt-3 text-sm sm:text-[15px] text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                  {service.description}
                </p>
              </div>

              <div className="mt-7 pt-5 border-t border-[#1E293B]/8 dark:border-white/10 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  {service.highlight}
                </span>

                <button
                  type="button"
                  onClick={() => onServiceAction(service)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#EA580C] hover:text-[#C2410C] dark:text-[#FB923C] dark:hover:text-[#FDBA74] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] rounded-md"
                >
                  <span>{service.ctaLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
