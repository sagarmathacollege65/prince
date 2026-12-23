import {
  Check,
  ChevronDown,
  MessageSquarePlus,
  Send,
  Star,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { GuestReview, MenuItem } from '../data/restaurantData';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { validateReviewInput } from '../utils/reviews';

interface ReviewsSectionProps {
  reviews: GuestReview[];
  menuItems: MenuItem[];
  averageRating: number;
  totalReviewCount: number;
  onAddGuestReview: (payload: {
    name: string;
    visitContext: string;
    dishOrdered: string;
    rating: number;
    quote: string;
  }) => void;
}

const VISIT_OPTIONS = [
  'Express Doorstep Delivery',
  'Table Reservation · Dine-In',
  'Custom Catering & Events',
];

interface StyledDropdownProps {
  id: string;
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}

function StyledDropdown({
  id,
  label,
  value,
  options,
  onChange,
}: StyledDropdownProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative">
      <label
        id={`${id}-label`}
        htmlFor={id}
        className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
      >
        {label}
      </label>

      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}`}
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border px-3.5 py-2.5 text-left text-sm font-medium text-[#1C1917] dark:text-[#FAF8F5] transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
          open
            ? 'border-[#EA580C] ring-2 ring-[#EA580C]/15'
            : 'border-[#1E293B]/15 dark:border-white/15 hover:border-[#EA580C]/55'
        }`}
      >
        <span className="truncate">{value}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#EA580C] shrink-0 transition-transform duration-200 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-labelledby={`${id}-label`}
          data-testid={`${id}-listbox`}
          className="animate-toast-in absolute left-0 right-0 mt-2 z-30 max-h-60 overflow-y-auto rounded-2xl bg-white dark:bg-[#231F1C] border border-[#1E293B]/12 dark:border-white/15 shadow-xl p-1.5 space-y-0.5"
        >
          {options.map((option) => {
            const isSelected = option === value;
            return (
              <li key={option} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-sm transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] font-semibold'
                      : 'text-[#1E293B] dark:text-[#E7E5E4] hover:bg-[#FAF8F5] dark:hover:bg-white/8'
                  }`}
                >
                  <span className="truncate">{option}</span>
                  {isSelected && (
                    <Check
                      className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function ReviewsSection({
  reviews,
  menuItems,
  averageRating,
  totalReviewCount,
  onAddGuestReview,
}: ReviewsSectionProps) {
  const { ref, isVisible } = useScrollReveal<HTMLElement>();
  const [composerOpen, setComposerOpen] = useState(false);
  const [name, setName] = useState('');
  const [visitContext, setVisitContext] = useState(VISIT_OPTIONS[0]);
  const [dishOrdered, setDishOrdered] = useState(
    menuItems[0]?.name ?? 'Wood-Fired Special',
  );
  const [selectedRating, setSelectedRating] = useState(5);
  const [quote, setQuote] = useState('');
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    comment?: string;
    rating?: string;
  }>({});

  const dishOptions = menuItems.map((item) => item.name);
  const filledAverageStars = Math.round(averageRating);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateReviewInput({
      name,
      comment: quote,
      rating: selectedRating,
    });

    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    onAddGuestReview({
      name: name.trim(),
      visitContext,
      dishOrdered,
      rating: selectedRating,
      quote: quote.trim(),
    });

    setName('');
    setQuote('');
    setSelectedRating(5);
    setFormErrors({});
    setComposerOpen(false);
  };

  return (
    <section
      id="reviews"
      ref={ref}
      className={`scroll-mt-16 py-16 sm:py-20 lg:py-24 reveal-section ${
        isVisible ? 'is-visible' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#EA580C]">Guest Reviews</p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5]">
              Loved across local tables and doorstep deliveries.
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3 text-sm text-[#64748B] dark:text-[#A8A29E] tabular-nums">
              <div
                className="flex items-center gap-0.5 text-[#EA580C]"
                aria-label={`${averageRating.toFixed(1)} out of 5 stars`}
              >
                {Array.from({ length: 5 }).map((_, index) => (
                  <Star
                    key={index}
                    className={`w-4 h-4 ${
                      index < filledAverageStars
                        ? 'fill-current text-[#EA580C]'
                        : 'text-[#64748B]/35 dark:text-[#A8A29E]/35'
                    }`}
                    aria-hidden="true"
                  />
                ))}
              </div>
              <span data-testid="verified-average-summary">
                <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                  {averageRating.toFixed(1)} / 5
                </strong>{' '}
                verified average ({totalReviewCount}{' '}
                {totalReviewCount === 1 ? 'review' : 'reviews'})
              </span>
            </div>

            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              aria-expanded={composerOpen}
              className="inline-flex items-center gap-2 rounded-full border-2 border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] dark:border-[#FB923C] hover:bg-[#EA580C] hover:text-white dark:hover:text-white px-5 py-2 text-sm font-semibold transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              {composerOpen ? (
                <>
                  <X className="w-4 h-4" aria-hidden="true" />
                  <span>Close Form</span>
                </>
              ) : (
                <>
                  <MessageSquarePlus className="w-4 h-4" aria-hidden="true" />
                  <span>Write a Review</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Outside Guest Review Comment Composer */}
        {composerOpen && (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-8 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 shadow-sm p-6 sm:p-7 space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#1E293B]/8 dark:border-white/10">
              <div>
                <h3 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  Share Your Dining Experience
                </h3>
                <p className="text-xs sm:text-sm text-[#64748B] dark:text-[#A8A29E] mt-0.5">
                  Your star rating updates our verified average immediately.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <span className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                  {selectedRating} / 5
                </span>
                <div
                  role="radiogroup"
                  aria-label="Select overall star rating"
                  className="inline-flex items-center gap-1"
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const active = starValue <= selectedRating;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        role="radio"
                        aria-checked={selectedRating === starValue}
                        aria-label={`Rate ${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                        onClick={() => setSelectedRating(starValue)}
                        className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active
                              ? 'fill-[#EA580C] text-[#EA580C]'
                              : 'text-[#64748B]/40 dark:text-[#A8A29E]/40'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label
                  htmlFor="guest-review-name"
                  className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                >
                  Your Name
                </label>
                <input
                  id="guest-review-name"
                  type="text"
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value);
                    if (formErrors.name) {
                      setFormErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  placeholder="e.g. Jordan Lee"
                  className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                />
                {formErrors.name && (
                  <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                    {formErrors.name}
                  </p>
                )}
              </div>

              <StyledDropdown
                id="guest-review-visit"
                label="Experience Type"
                value={visitContext}
                options={VISIT_OPTIONS}
                onChange={setVisitContext}
              />

              <StyledDropdown
                id="guest-review-dish"
                label="Dish Ordered"
                value={dishOrdered}
                options={dishOptions}
                onChange={setDishOrdered}
              />
            </div>

            <div>
              <label
                htmlFor="guest-review-comment"
                className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
              >
                Your Review Comment
              </label>
              <textarea
                id="guest-review-comment"
                rows={3}
                value={quote}
                onChange={(event) => {
                  setQuote(event.target.value);
                  if (formErrors.comment) {
                    setFormErrors((prev) => ({ ...prev, comment: undefined }));
                  }
                }}
                placeholder="Tell other diners about the delivery speed, wood-fired flavors, or table service..."
                className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C] resize-none"
              />
              {formErrors.comment && (
                <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                  {formErrors.comment}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                className="px-4 py-2.5 text-sm font-semibold text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-shine inline-flex items-center gap-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white text-sm font-semibold px-6 py-2.5 shadow-sm transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Post Guest Review</span>
              </button>
            </div>
          </form>
        )}

        <div
          data-testid="guest-reviews-grid"
          className="mt-10 sm:mt-12 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8"
        >
          {reviews.map((review) => (
            <figure
              key={review.id}
              className="orange-orbit-card bg-white dark:bg-[#1C1917] rounded-2xl p-7 shadow-sm border border-[#1E293B]/6 dark:border-white/10 flex flex-col justify-between transition-all duration-300"
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <div
                    className="flex items-center gap-0.5 text-[#EA580C]"
                    aria-label={`${review.rating} out of 5 stars`}
                  >
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${
                          idx < review.rating
                            ? 'fill-current text-[#EA580C]'
                            : 'text-[#64748B]/30 dark:text-[#A8A29E]/30'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="text-xs font-medium text-[#15803D] dark:text-[#4ADE80]">
                    {review.visitContext}
                  </span>
                </div>

                <blockquote className="mt-5 text-[15px] text-[#1E293B] dark:text-[#E7E5E4] leading-relaxed">
                  &ldquo;{review.quote}&rdquo;
                </blockquote>
              </div>

              <figcaption className="mt-6 pt-4 border-t border-[#1E293B]/8 dark:border-white/10">
                <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  {review.name}
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] mt-0.5">
                  {review.role} · Ordered {review.dishOrdered}
                </p>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
