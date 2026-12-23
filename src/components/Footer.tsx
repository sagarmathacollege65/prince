import { Clock, Instagram, Mail, MapPin, Phone } from 'lucide-react';

interface FooterProps {
  onSocialClick: (platform: string) => void;
  onOpenAdmin?: () => void;
}

export function Footer({ onSocialClick, onOpenAdmin }: FooterProps) {
  return (
    <footer className="bg-[#1C1917] text-[#FAF8F5] border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-10 lg:gap-8">
          {/* Column 1: Brand & Social */}
          <div>
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 text-[#FAF8F5] whitespace-nowrap"
            >
              <span
                className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0"
                aria-hidden="true"
              >
                <svg viewBox="0 0 24 24" className="w-4.5 h-4.5 fill-none stroke-current" strokeWidth="2.1">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3c1.8 2.4 4.5 4.9 4.5 8.6a4.5 4.5 0 1 1-9 0c0-1.6.7-3.2 1.8-4.5.2 1.2.9 2.1 1.8 2.5C11.1 7.2 11.4 5 12 3Z"
                  />
                </svg>
              </span>
              <span className="font-[family-name:var(--font-display)] text-xl font-bold tracking-tight">
                Saffron &amp; Hearth
              </span>
            </a>

            <p className="mt-4 text-sm text-[#FAF8F5]/70 leading-relaxed">
              Neighborhood wood-fired kitchen crafting sourdough pizzas, saffron mains, and
              seasonal starters for dine-in and 30-minute doorstep delivery.
            </p>

            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSocialClick('Instagram')}
                aria-label="Follow Saffron & Hearth on Instagram"
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-[#EA580C] text-[#FAF8F5] flex items-center justify-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <Instagram className="w-4.5 h-4.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onSocialClick('X')}
                aria-label="Follow Saffron & Hearth on X"
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-[#EA580C] text-[#FAF8F5] flex items-center justify-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </button>

              <button
                type="button"
                onClick={() => onSocialClick('Facebook')}
                aria-label="Follow Saffron & Hearth on Facebook"
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-[#EA580C] text-[#FAF8F5] flex items-center justify-center transition-colors duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
                  <path d="M13.5 21v-8.2h2.7l.4-3.2h-3.1V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.1 1.5-4.1 4.2v2.4H7.5v3.2h2.7V21h3.3z" />
                </svg>
              </button>
            </div>
          </div>

          {/* Column 2: Kitchen & Dining Hours */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] tracking-wide flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <span>Restaurant Hours</span>
            </h3>
            <dl className="mt-4 space-y-2.5 text-sm text-[#FAF8F5]/72 tabular-nums">
              <div className="flex justify-between gap-4">
                <dt>Mon – Thu</dt>
                <dd className="text-[#FAF8F5]">11:30 AM – 10:00 PM</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Fri – Sat</dt>
                <dd className="text-[#FAF8F5]">11:30 AM – 11:30 PM</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt>Sunday</dt>
                <dd className="text-[#FAF8F5]">12:00 PM – 9:30 PM</dd>
              </div>
            </dl>
          </div>

          {/* Column 3: Location & Contact */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] tracking-wide">
              Location &amp; Contact
            </h3>
            <ul className="mt-4 space-y-3 text-sm text-[#FAF8F5]/72">
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>418 Alder Grove Ave, Suite 102, Portland, OR 97205</span>
              </li>
              <li className="flex items-center gap-2.5 tabular-nums">
                <Phone className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>(503) 555-0194</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>hello@saffronandhearth.com</span>
              </li>
            </ul>
          </div>

          {/* Column 4: Quick Links */}
          <div>
            <h3 className="text-sm font-bold text-[#FAF8F5] tracking-wide">
              Quick Links
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[#FAF8F5]/72">
              <li>
                <a href="#explore-menu" className="hover:text-[#EA580C] transition-colors">
                  Explore Menu
                </a>
              </li>
              <li>
                <a href="#services" className="hover:text-[#EA580C] transition-colors">
                  Our Services
                </a>
              </li>
              <li>
                <a href="#how-it-works" className="hover:text-[#EA580C] transition-colors">
                  How It Works
                </a>
              </li>
              <li>
                <a href="#reviews" className="hover:text-[#EA580C] transition-colors">
                  Guest Reviews
                </a>
              </li>
              {onOpenAdmin && (
                <li>
                  <button
                    type="button"
                    data-testid="footer-admin-link"
                    onClick={onOpenAdmin}
                    className="hover:text-[#EA580C] transition-colors cursor-pointer text-left"
                  >
                    Admin Portal
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#FAF8F5]/55">
          <p>© {new Date().getFullYear()} Saffron &amp; Hearth Kitchen. All rights reserved.</p>
          <p>Fresh local ingredients · Grade A+ open hearth</p>
        </div>
      </div>
    </footer>
  );
}
