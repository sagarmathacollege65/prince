import { Eye, Plus, Search, Sparkles, Star, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MenuItem } from '../data/restaurantData';
import { formatPrice, getFoodSearchSuggestions, type TastingTray } from '../utils/menu';
import type { Point2D } from '../utils/mikasaBot';

interface FoodSearchModalProps {
  isOpen: boolean;
  menuItems: MenuItem[];
  tray: TastingTray;
  onClose: () => void;
  onPreviewDish: (item: MenuItem) => void;
  onAddDish: (item: MenuItem, sourcePoint?: Point2D) => void;
}

const POPULAR_SEARCH_TERMS = [
  'Mo:Mo',
  'Chowmein',
  'Laphing',
  'Wai Wai Sadeko',
  'Sekuwa',
  'Thakali',
  'Pizza',
  'Risotto',
];

export function FoodSearchModal({
  isOpen,
  menuItems,
  tray,
  onClose,
  onPreviewDish,
  onAddDish,
}: FoodSearchModalProps) {
  const [query, setQuery] = useState('');
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const trimmed = query.trim();

  const suggestions = useMemo(
    () => getFoodSearchSuggestions(menuItems, query, 2, 6),
    [menuItems, query],
  );

  useEffect(() => {
    if (!isOpen) return;
    setHighlightedIndex(0);
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      } else if (event.key === 'ArrowDown' && suggestions.length > 0) {
        event.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
      } else if (event.key === 'ArrowUp' && suggestions.length > 0) {
        event.preventDefault();
        setHighlightedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
      } else if (event.key === 'Enter' && suggestions.length > 0) {
        const picked = suggestions[highlightedIndex];
        if (picked) {
          event.preventDefault();
          onClose();
          onPreviewDish(picked);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, suggestions, highlightedIndex, onClose, onPreviewDish]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center p-4 sm:p-6 pt-14 sm:pt-20 bg-[#1C1917]/75"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="food-search-title"
        data-testid="food-search-modal"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl rounded-3xl bg-[#FAF8F5] dark:bg-[#171412] text-[#1E293B] dark:text-[#FAF8F5] shadow-2xl border border-[#1E293B]/12 dark:border-white/12 overflow-hidden flex flex-col max-h-[82vh]"
      >
        {/* Top Search Input Header */}
        <div className="p-4 sm:p-5 bg-white dark:bg-[#1C1917] border-b border-[#1E293B]/10 dark:border-white/10">
          <div className="flex items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              <h2
                id="food-search-title"
                className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]"
              >
                Search Food Menu
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close food search"
              className="w-8 h-8 rounded-full text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4.5 h-4.5" />
            </button>
          </div>

          <div className="relative">
            <Search
              className="w-4.5 h-4.5 text-[#EA580C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id="global-food-search-input"
              data-testid="global-food-search-input"
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Type 2+ letters: mo (momo), cho (chowmein), lap (laphing), wai..."
              autoComplete="off"
              className="w-full rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-10 pr-10 py-3 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/80 focus:outline-none focus:border-[#EA580C]"
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#1E293B]/10 dark:bg-white/12 hover:bg-[#EA580C] hover:text-white flex items-center justify-center text-[#64748B] dark:text-[#D6D3D1] transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Auto-Suggestion Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {trimmed.length < 2 ? (
            <div className="space-y-4">
              {trimmed.length === 1 && (
                <p className="text-xs font-medium text-[#EA580C] dark:text-[#FB923C]">
                  Type 1 more letter to unlock live food auto-suggestions…
                </p>
              )}

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  Popular Nepali &amp; Wood-Fired Searches
                </p>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCH_TERMS.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] px-3 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] transition-colors cursor-pointer"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  Featured Nepali Specials
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {menuItems
                    .filter((item) => item.category === 'Nepali Specials')
                    .slice(0, 4)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/8 dark:border-white/10 p-2.5 flex items-center gap-3"
                      >
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          referrerPolicy="no-referrer"
                          className="w-14 h-12 rounded-xl object-cover shrink-0 bg-[#1C1917]/10"
                        />
                        <div className="min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPreviewDish(item);
                            }}
                            className="text-left text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] truncate block w-full cursor-pointer"
                          >
                            {item.name}
                          </button>
                          <p className="text-xs font-bold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                            {formatPrice(item.price)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={(event) => {
                            const rect = event.currentTarget.getBoundingClientRect();
                            onClose();
                            onAddDish(item, {
                              x: rect.left + rect.width / 2,
                              y: rect.top + rect.height / 2,
                            });
                          }}
                          aria-label={`Add ${item.name} to cart`}
                          className="w-8 h-8 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shrink-0 cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                No dishes found matching &ldquo;{trimmed}&rdquo;
              </p>
              <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">
                Try searching for momo, chowmein, laphing, wai wai sadeko, sekuwa, thakali, or
                pizza.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#64748B] dark:text-[#A8A29E]">
                <span className="font-semibold">
                  Auto-Suggestions ({suggestions.length} matching{' '}
                  {suggestions.length === 1 ? 'dish' : 'dishes'})
                </span>
                <span className="hidden sm:inline">↑↓ to navigate · Enter to preview</span>
              </div>

              <ul
                role="listbox"
                aria-label="Food search auto-suggestions"
                data-testid="search-autosuggest-list"
                className="space-y-2"
              >
                {suggestions.map((item, idx) => {
                  const isHighlighted = idx === highlightedIndex;
                  const qty = tray[item.id] ?? 0;

                  return (
                    <li
                      key={item.id}
                      role="option"
                      aria-selected={isHighlighted}
                      data-testid="search-suggestion-item"
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      className={`rounded-2xl p-3 border transition-all flex items-center gap-3.5 ${
                        isHighlighted
                          ? 'bg-white dark:bg-[#1C1917] border-[#EA580C] shadow-sm'
                          : 'bg-white/80 dark:bg-[#1C1917]/80 border-[#1E293B]/10 dark:border-white/10'
                      }`}
                    >
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        referrerPolicy="no-referrer"
                        className="w-16 h-12 sm:w-20 sm:h-14 rounded-xl object-cover shrink-0 bg-[#1C1917]/10"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                          <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                            {item.category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.dietaryTag}</span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 tabular-nums">
                            <Star className="w-3 h-3 fill-[#EA580C] text-[#EA580C]" aria-hidden="true" />
                            {item.rating.toFixed(1)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                          {item.description}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row items-end sm:items-center gap-2 shrink-0">
                        <span className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                          {formatPrice(item.price)}
                        </span>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onPreviewDish(item);
                            }}
                            aria-label={`Preview ${item.name}`}
                            className="inline-flex items-center gap-1 rounded-xl border border-[#1E293B]/15 dark:border-white/15 hover:border-[#EA580C] hover:text-[#EA580C] px-2.5 py-1.5 text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] transition-colors cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">View</span>
                          </button>

                          <button
                            type="button"
                            onClick={(event) => {
                              const rect = event.currentTarget.getBoundingClientRect();
                              onClose();
                              onAddDish(item, {
                                x: rect.left + rect.width / 2,
                                y: rect.top + rect.height / 2,
                              });
                            }}
                            aria-label={`Add ${item.name} to cart`}
                            className="relative inline-flex items-center gap-1 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>{qty > 0 ? `Add (${qty})` : 'Add'}</span>
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
