import { Home, LogOut, Menu, Moon, Search, ShoppingBag, Sun, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { SignedInUser } from '../utils/auth';
import { WinterFairyLights } from './WinterFairyLights';

interface NavbarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  user: SignedInUser | null;
  cartCount: number;
  onOpenSearch: () => void;
  onOpenCart: () => void;
  onLoginClick: () => void;
  onRegisterClick: () => void;
  onSignOut: () => void;
  onOpenAdmin?: () => void;
}

const NAV_LINKS = [
  { label: 'Explore Menu', href: '#explore-menu' },
  { label: 'Services', href: '#services' },
  { label: 'Statement', href: '#statement' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Reviews', href: '#reviews' },
];

export function Navbar({
  theme,
  onToggleTheme,
  user,
  cartCount,
  onOpenSearch,
  onOpenCart,
  onLoginClick,
  onRegisterClick,
  onSignOut,
  onOpenAdmin,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 12);
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const isDark = theme === 'dark';

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        scrolled
          ? 'bg-[#FAF8F5]/97 dark:bg-[#12100E]/97 shadow-xs border-b border-[#1E293B]/10 dark:border-white/10'
          : 'bg-[#FAF8F5]/96 dark:bg-[#12100E]/96 border-b border-[#1E293B]/6 dark:border-white/8'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#top"
          className="inline-flex items-center gap-2.5 text-[#1C1917] dark:text-[#FAF8F5] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EA580C] rounded-md"
        >
          <span
            className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-xs"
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

        {/* Zone 2: Center Navigation Links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 lg:gap-9"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="relative py-1 text-sm font-medium text-[#1E293B]/80 dark:text-[#FAF8F5]/80 hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors duration-200 whitespace-nowrap shrink-0 after:content-[''] after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-0 after:bg-[#EA580C] hover:after:w-full after:transition-all after:duration-200 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#EA580C] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Search + Cart + Theme Toggle + Auth Actions + Mobile Hamburger */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            data-testid="navbar-search-btn"
            aria-label="Search food menu"
            title="Search food (Ctrl+K)"
            className="inline-flex items-center justify-center gap-2 h-10 px-2.5 lg:px-3.5 rounded-full border border-[#1E293B]/12 dark:border-white/15 bg-white/80 dark:bg-[#1C1917] text-[#1E293B] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="hidden lg:inline text-xs font-semibold whitespace-nowrap">
              Search Food
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            data-testid="navbar-cart-btn"
            aria-label={cartCount > 0 ? `Open order cart (${cartCount} items)` : 'Open order cart'}
            title="Order Cart & Checkout"
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#1E293B]/12 dark:border-white/15 bg-white/80 dark:bg-[#1C1917] text-[#1E293B] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            <ShoppingBag className="w-4.5 h-4.5" aria-hidden="true" />
            {cartCount > 0 && (
              <span
                data-testid="navbar-cart-badge"
                className="absolute -top-1 -right-1 min-w-[20px] h-5 px-1 rounded-full bg-[#EA580C] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs"
              >
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={isDark}
            title={isDark ? 'Light mode' : 'Dark mode'}
            className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-[#1E293B]/12 dark:border-white/15 bg-white/80 dark:bg-[#1C1917] text-[#1E293B] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors duration-200 shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            {isDark ? (
              <Sun className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Moon className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </button>

          <div className="hidden md:flex items-center gap-3">
            {user ? (
              <>
                <div className="flex flex-col items-end leading-tight max-w-[165px]">
                  <span className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate max-w-full">
                    Hi, {user.name.split(' ')[0]}
                  </span>
                  {user.homeLocation && (
                    <span
                      data-testid="navbar-user-home-location"
                      title={`Saved Home: ${user.homeLocation}`}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80] truncate max-w-full"
                    >
                      <Home className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="truncate">{user.homeLocation}</span>
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#1E293B]/18 dark:border-white/18 text-[#1E293B] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={onLoginClick}
                  className="rounded-full border-2 border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] dark:border-[#FB923C] hover:bg-[#EA580C] dark:hover:bg-[#EA580C] hover:text-white dark:hover:text-white px-5 py-2 text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={onRegisterClick}
                  className="btn-shine rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] text-white shadow-md hover:shadow-lg hover:scale-105 hover:bg-[#C2410C] hover:from-[#C2410C] hover:to-[#B43C08] px-5 py-2 text-sm font-semibold transition-all duration-300 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  Register
                </button>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl text-[#1E293B] dark:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <div
        id="mobile-nav-drawer"
        className={`md:hidden overflow-hidden transition-all duration-300 ease-out bg-[#FAF8F5] dark:bg-[#12100E] border-b border-[#1E293B]/10 dark:border-white/10 ${
          mobileMenuOpen ? 'max-h-[400px] opacity-100' : 'max-h-0 opacity-0 border-b-0 pointer-events-none'
        }`}
      >
        <nav
          aria-label="Mobile navigation"
          className="px-4 pt-2 pb-5 flex flex-col gap-1"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-3 text-base font-medium text-[#1E293B] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] hover:bg-[#1E293B]/4 dark:hover:bg-white/6 rounded-xl transition-colors"
            >
              {link.label}
            </a>
          ))}
          {onOpenAdmin && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="px-3 py-3 text-left text-base font-medium text-[#EA580C] dark:text-[#FB923C] hover:bg-[#1E293B]/4 dark:hover:bg-white/6 rounded-xl transition-colors cursor-pointer"
            >
              Admin Portal
            </button>
          )}

          {user ? (
            <div className="flex items-center justify-between gap-3 pt-3 mt-2 border-t border-[#1E293B]/10 dark:border-white/10 px-2">
              <span className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                Signed in as {user.name}
              </span>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignOut();
                }}
                className="min-h-[40px] rounded-full border border-[#1E293B]/20 dark:border-white/20 px-4 py-1.5 text-xs font-semibold text-[#1E293B] dark:text-[#FAF8F5] cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-3 mt-2 border-t border-[#1E293B]/10 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLoginClick();
                }}
                className="min-h-[44px] rounded-full border-2 border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] dark:border-[#FB923C] hover:bg-[#EA580C] hover:text-white px-4 py-2.5 text-sm font-semibold transition-all duration-200 cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onRegisterClick();
                }}
                className="btn-shine min-h-[44px] rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] text-white shadow-md hover:bg-[#C2410C] px-4 py-2.5 text-sm font-semibold transition-all duration-300 cursor-pointer"
              >
                Register
              </button>
            </div>
          )}
        </nav>
      </div>
      <WinterFairyLights />
    </header>
  );
}
