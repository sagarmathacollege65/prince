import { ArrowRight, Eye, Plus, Search, Star, Utensils, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MENU_CATEGORIES,
  type DietaryTag,
  type MenuCategory,
  type MenuItem,
} from '../data/restaurantData';
import { useScrollReveal } from '../hooks/useScrollReveal';
import {
  filterMenuItemsBySearch,
  formatPrice,
  getCategoryCounts,
  getFoodSearchSuggestions,
  type TastingTray,
} from '../utils/menu';
import type { Point2D } from '../utils/mikasaBot';

interface DishRatingInfo {
  rating: number;
  reviewCount: number;
}

interface MenuSectionProps {
  items: MenuItem[];
  dishRatings: Record<string, DishRatingInfo>;
  activeCategory: MenuCategory;
  onCategoryChange: (category: MenuCategory) => void;
  tray: TastingTray;
  trayCount: number;
  traySubtotal: number;
  onOpenCart: () => void;
  onClearTray: () => void;
  onAddDish: (item: MenuItem, sourcePoint?: Point2D) => void;
  onPreviewDish: (item: MenuItem) => void;
  onReserveBannerClick: () => void;
}

function getDietaryBadgeStyle(tag: DietaryTag): string {
  switch (tag) {
    case 'Veg':
      return 'bg-[#15803D] text-white';
    case 'Spicy':
      return 'bg-[#EA580C] text-white';
    case "Chef's Special":
      return 'bg-[#1C1917]/90 text-[#FAF8F5]';
  }
}

interface MenuCardProps {
  item: MenuItem;
  rating: number;
  reviewCount: number;
  quantity: number;
  onAdd: (item: MenuItem, sourcePoint?: Point2D) => void;
  onPreview: (item: MenuItem) => void;
}

function MenuCard({
  item,
  rating,
  reviewCount,
  quantity,
  onAdd,
  onPreview,
}: MenuCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const isSoldOut = item.available === false;

  return (
    <article
      data-testid="menu-card"
      className={`orange-orbit-card group bg-white dark:bg-[#1C1917] rounded-2xl overflow-hidden shadow-sm border border-[#1E293B]/6 dark:border-white/10 transition-all duration-300 flex flex-col ${
        isSoldOut ? 'opacity-75' : 'hover:-translate-y-1'
      }`}
    >
      {/* Dish Image with Zoom & Quick Preview Affordance */}
      <div className="relative aspect-[4/3] overflow-hidden bg-[#1C1917]/5 dark:bg-black/30">
        {!imgFailed ? (
          <img
            src={item.image}
            alt={item.imageAlt}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-500 ease-out ${
              isSoldOut ? 'grayscale-[45%]' : ''
            } ${
              item.id === 'hearth-mezze-board'
                ? 'object-[22%_72%] scale-[1.35] group-hover:scale-[1.48]'
                : isSoldOut
                  ? ''
                  : 'group-hover:scale-110'
            }`}
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-[#F3EDE4] to-[#E6DCCF] dark:from-[#292524] dark:to-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5]">
            <Utensils className="w-7 h-7 text-[#EA580C] mb-2" aria-hidden="true" />
            <span className="text-xs font-semibold">{item.name}</span>
          </div>
        )}

        {/* Dietary Tag */}
        <span
          className={`absolute top-3 left-3 px-2.5 py-1 rounded-md text-xs font-semibold tracking-tight shadow-xs ${getDietaryBadgeStyle(
            item.dietaryTag,
          )}`}
        >
          {item.dietaryTag}
        </span>

        {isSoldOut && (
          <span
            data-testid="menu-sold-out-tag"
            className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#1C1917]/90 text-[#FAF8F5] text-xs font-semibold tracking-tight shadow-xs"
          >
            Sold Out
          </span>
        )}

        {/* Interactive Quick Preview Button */}
        <button
          type="button"
          onClick={() => onPreview(item)}
          aria-label={`Quick preview ${item.name}`}
          className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-lg bg-white/95 dark:bg-[#1C1917]/95 hover:bg-white dark:hover:bg-[#25211E] text-[#1C1917] dark:text-[#FAF8F5] px-3 py-1.5 text-xs font-semibold shadow-sm opacity-95 lg:opacity-0 lg:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
        >
          <Eye className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
          <span>Quick Preview</span>
        </button>
      </div>

      {/* Card Body */}
      <div className="p-5 flex flex-col flex-1">
        <div className="flex items-center gap-1.5 text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
          <Star
            className="w-3.5 h-3.5 fill-[#EA580C] text-[#EA580C] shrink-0"
            aria-hidden="true"
          />
          <span className="font-semibold text-[#1E293B] dark:text-[#FAF8F5]">
            {rating.toFixed(1)}
          </span>
          <span className="text-[#64748B] dark:text-[#A8A29E]">({reviewCount})</span>
          <span aria-hidden="true">·</span>
          <span>{item.prepTime}</span>
        </div>

        <h3 className="mt-2 font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
          {item.name}
        </h3>

        <p className="mt-2 text-sm text-[#64748B] dark:text-[#A8A29E] leading-relaxed line-clamp-2 flex-1">
          {item.description}
        </p>

        <div className="mt-4 pt-3.5 border-t border-[#1E293B]/8 dark:border-white/10 flex items-center justify-between gap-2">
          <span className="text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
            {formatPrice(item.price)}
          </span>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onPreview(item)}
              className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] px-2 py-1.5 rounded-md transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              Details &amp; Reviews
            </button>

            <button
              type="button"
              disabled={isSoldOut}
              onClick={(event) => {
                if (isSoldOut) return;
                const rect = event.currentTarget.getBoundingClientRect();
                onAdd(item, {
                  x: rect.left + rect.width / 2,
                  y: rect.top + rect.height / 2,
                });
              }}
              aria-label={isSoldOut ? `${item.name} is sold out` : `Add ${item.name} to tasting list`}
              className={`relative w-10 h-10 rounded-full flex items-center justify-center shadow-xs transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
                isSoldOut
                  ? 'bg-[#64748B]/30 text-[#64748B] dark:text-[#A8A29E] cursor-not-allowed'
                  : 'bg-[#EA580C] hover:bg-[#C2410C] text-white hover:scale-105 cursor-pointer'
              }`}
            >
              <Plus className="w-4.5 h-4.5" aria-hidden="true" />
              {!isSoldOut && quantity > 0 && (
                <span
                  aria-label={`${quantity} selected`}
                  className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] text-[11px] font-bold flex items-center justify-center tabular-nums shadow-xs"
                >
                  {quantity}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

export function MenuSection({
  items,
  dishRatings,
  activeCategory,
  onCategoryChange,
  tray,
  trayCount,
  traySubtotal,
  onOpenCart,
  onClearTray,
  onAddDish,
  onPreviewDish,
  onReserveBannerClick,
}: MenuSectionProps) {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement | null>(null);

  const trimmedQuery = searchQuery.trim();
  const filteredItems = useMemo(
    () => filterMenuItemsBySearch(items, activeCategory, searchQuery),
    [items, activeCategory, searchQuery],
  );
  const autoSuggestions = useMemo(
    () => getFoodSearchSuggestions(items, searchQuery, 2, 6),
    [items, searchQuery],
  );
  const categoryCounts = useMemo(() => getCategoryCounts(items), [items]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSuggestOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  return (
    <section
      id="explore-menu"
      ref={ref}
      className={`scroll-mt-16 py-16 sm:py-20 lg:py-24 border-t border-[#1E293B]/8 dark:border-white/10 reveal-section ${
        isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
              Seasonal Hearth Kitchen
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5]">
              Explore Our Menu
            </h2>
            <p className="mt-3 text-base text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
              Filter by course, open any dish to read or post guest reviews, or tap{' '}
              <span className="font-semibold text-[#1E293B] dark:text-[#FAF8F5]">+</span> to
              order for doorstep delivery, table service, or your room.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm text-[#64748B] dark:text-[#A8A29E] tabular-nums shrink-0">
            {trayCount > 0 && (
              <div className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#15803D] hover:bg-[#166534] text-white px-4 py-1.5 text-xs font-semibold shadow-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  <span>
                    Checkout ({trayCount} · {formatPrice(traySubtotal)})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onClearTray}
                  className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] underline underline-offset-2 cursor-pointer"
                >
                  Clear
                </button>
              </div>
            )}
            <p className="whitespace-nowrap">
              Showing{' '}
              <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {filteredItems.length}
              </span>{' '}
              {filteredItems.length === 1 ? 'dish' : 'dishes'} in{' '}
              <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                {activeCategory}
              </span>
            </p>
          </div>
        </div>

        {/* Inline Search Food Bar (2+ char Auto-Suggestions) + Category Filter Tabs */}
        <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Category Tabs */}
          <div
            role="tablist"
            aria-label="Filter menu by category"
            className="flex items-center gap-2 overflow-x-auto pb-2 lg:pb-0 -mx-1 px-1"
          >
            {MENU_CATEGORIES.map((category) => {
              const isActive = activeCategory === category;
              return (
                <button
                  key={category}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  onClick={() => onCategoryChange(category)}
                  className={`min-h-[42px] px-4 py-2 rounded-full text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
                    isActive
                      ? 'bg-[#EA580C] text-white shadow-sm'
                      : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border border-[#1E293B]/10 dark:border-white/12 hover:border-[#EA580C]/45 hover:text-[#EA580C] dark:hover:text-[#FB923C]'
                  }`}
                >
                  <span>{category}</span>
                  <span
                    className={`ml-1.5 text-xs tabular-nums ${
                      isActive ? 'text-white/85' : 'text-[#64748B] dark:text-[#A8A29E]'
                    }`}
                  >
                    ({categoryCounts[category]})
                  </span>
                </button>
              );
            })}
          </div>

          {/* Inline Food Search with Auto-Suggestion Dropdown */}
          <div ref={searchBoxRef} className="relative w-full lg:w-80 shrink-0">
            <Search
              className="w-4 h-4 text-[#EA580C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="menu-search-input"
              value={searchQuery}
              onFocus={() => setSuggestOpen(true)}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setSuggestOpen(true);
              }}
              placeholder="Search momo, chowmein, laphing, wai..."
              aria-label="Search menu dishes"
              autoComplete="off"
              className="w-full h-[42px] rounded-full bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 pl-10 pr-9 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/75 focus:outline-none focus:border-[#EA580C] shadow-xs"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSuggestOpen(false);
                }}
                aria-label="Clear menu search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#1E293B]/8 dark:bg-white/10 hover:bg-[#EA580C] hover:text-white flex items-center justify-center text-[#64748B] dark:text-[#D6D3D1] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}

            {/* Live 2+ Letter Auto-Suggestions Dropdown */}
            {suggestOpen && trimmedQuery.length >= 2 && (
              <div
                data-testid="menu-autosuggest-dropdown"
                className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 shadow-xl overflow-hidden"
              >
                {autoSuggestions.length === 0 ? (
                  <p className="px-4 py-3 text-xs text-[#64748B] dark:text-[#A8A29E]">
                    No food items match &ldquo;{trimmedQuery}&rdquo;. Try momo, chowmein, laphing,
                    or wai wai.
                  </p>
                ) : (
                  <ul role="listbox" aria-label="Matching food suggestions" className="divide-y divide-[#1E293B]/6 dark:divide-white/8">
                    {autoSuggestions.map((dish) => (
                      <li
                        key={dish.id}
                        className="p-2.5 hover:bg-[#FAF8F5] dark:hover:bg-[#25211E] transition-colors flex items-center gap-2.5"
                      >
                        <img
                          src={dish.image}
                          alt={dish.imageAlt}
                          referrerPolicy="no-referrer"
                          className="w-11 h-9 rounded-lg object-cover shrink-0 bg-[#1C1917]/10"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSuggestOpen(false);
                            onPreviewDish(dish);
                          }}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                            {dish.name}
                          </p>
                          <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                            {dish.category} ·{' '}
                            <span className="font-semibold text-[#EA580C] dark:text-[#FB923C]">
                              {formatPrice(dish.price)}
                            </span>
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={(event) => {
                            const rect = event.currentTarget.getBoundingClientRect();
                            setSuggestOpen(false);
                            onAddDish(dish, {
                              x: rect.left + rect.width / 2,
                              y: rect.top + rect.height / 2,
                            });
                          }}
                          aria-label={`Add ${dish.name} to cart`}
                          className="w-7 h-7 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Responsive Menu Grid */}
        <div
          data-testid="menu-grid"
          className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6"
        >
          {filteredItems.map((item) => {
            const summary = dishRatings[item.id] ?? {
              rating: item.rating,
              reviewCount: item.reviewCount,
            };
            return (
              <MenuCard
                key={item.id}
                item={item}
                rating={summary.rating}
                reviewCount={summary.reviewCount}
                quantity={tray[item.id] ?? 0}
                onAdd={onAddDish}
                onPreview={onPreviewDish}
              />
            );
          })}

          {filteredItems.length === 0 && (
            <div className="sm:col-span-2 lg:col-span-4 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-10 text-center space-y-3">
              <p className="font-[family-name:var(--font-display)] text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                No dishes matched &ldquo;{trimmedQuery}&rdquo;
              </p>
              <p className="text-sm text-[#64748B] dark:text-[#A8A29E]">
                Try searching for momo, chowmein, laphing, wai wai sadeko, sekuwa, or switch to All
                categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onCategoryChange('All');
                }}
                className="rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-5 py-2 text-xs font-semibold cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          )}

          {/* Full-width Editorial Chef's Counter Card balancing the 12-item 4-col grid */}
          {activeCategory === 'All' && !trimmedQuery && (
            <aside className="orange-orbit-card sm:col-span-2 lg:col-span-4 rounded-2xl bg-[#1C1917] dark:bg-[#24201D] border border-transparent dark:border-white/10 text-[#FAF8F5] p-7 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 shadow-sm transition-all duration-300">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-[#EA580C] tracking-wide">
                  Nightly Hearth Seating · 5:00 PM – 10:30 PM
                </p>
                <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold leading-snug text-[#FAF8F5]">
                  Chef&apos;s Five-Course Wood-Fired &amp; Himalayan Tasting
                </h3>
                <p className="mt-2.5 text-sm sm:text-base text-[#FAF8F5]/75 leading-relaxed">
                  Planning a celebration or dietary-tailored dinner? Reserve our open-hearth
                  counter for bespoke seasonal courses, Himalayan spice pairings, and sommelier
                  pours.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 shrink-0">
                <div className="text-xs text-[#FAF8F5]/75 tabular-nums">
                  <span className="font-semibold text-[#FAF8F5]">Rs. 4,500 / guest</span>
                  <span className="mx-2" aria-hidden="true">·</span>
                  <span>Vegetarian &amp; allergen menus ready</span>
                </div>

                <button
                  type="button"
                  onClick={onReserveBannerClick}
                  className="inline-flex items-center gap-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold px-5 py-2.5 transition-all duration-200 hover:scale-105 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  <span>Reserve Hearth Seats</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}
