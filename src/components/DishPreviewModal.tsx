import { Clock, Flame, MessageSquare, Minus, Plus, Send, Star, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { DishComment, MenuItem } from '../data/restaurantData';
import { formatPrice } from '../utils/menu';
import type { Point2D } from '../utils/mikasaBot';
import { validateReviewInput } from '../utils/reviews';

interface DishPreviewModalProps {
  dish: MenuItem | null;
  rating: number;
  reviewCount: number;
  comments: DishComment[];
  quantity: number;
  onClose: () => void;
  onAdd: (item: MenuItem, sourcePoint?: Point2D) => void;
  onRemove: (item: MenuItem) => void;
  onSubmitComment: (
    dish: MenuItem,
    payload: { author: string; rating: number; comment: string },
  ) => void;
}

export function DishPreviewModal({
  dish,
  rating,
  reviewCount,
  comments,
  quantity,
  onClose,
  onAdd,
  onRemove,
  onSubmitComment,
}: DishPreviewModalProps) {
  const [author, setAuthor] = useState('');
  const [selectedRating, setSelectedRating] = useState(5);
  const [commentText, setCommentText] = useState('');
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    comment?: string;
    rating?: string;
  }>({});
  const reviewsSectionRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!dish) return;
    setAuthor('');
    setSelectedRating(5);
    setCommentText('');
    setFormErrors({});
  }, [dish?.id]);

  useEffect(() => {
    if (!dish) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dish, onClose]);

  if (!dish) return null;

  const handleReviewSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateReviewInput({
      name: author,
      comment: commentText,
      rating: selectedRating,
    });
    if (!validation.valid) {
      setFormErrors(validation.errors);
      return;
    }

    onSubmitComment(dish, {
      author: author.trim(),
      rating: selectedRating,
      comment: commentText.trim(),
    });
    setAuthor('');
    setSelectedRating(5);
    setCommentText('');
    setFormErrors({});
  };

  const scrollToDishReviews = () => {
    reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1C1917]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-dish-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-2xl bg-[#FAF8F5] dark:bg-[#1C1917] rounded-3xl overflow-hidden shadow-2xl border border-[#1E293B]/10 dark:border-white/10 max-h-[90vh] flex flex-col"
      >
        {/* Top Photo Header */}
        <div className="relative h-52 sm:h-60 bg-[#1C1917] shrink-0">
          <img
            src={dish.image}
            alt={dish.imageAlt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/75 via-transparent to-[#1C1917]/25"
          />

          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish preview"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-[#1C1917]/75 hover:bg-[#1C1917] text-white flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex items-end justify-between gap-4 text-[#FAF8F5]">
            <div>
              <p className="text-xs font-semibold text-[#FAF8F5]/85">
                {dish.category} · {dish.dietaryTag}
              </p>
              <h3
                id="preview-dish-title"
                className="mt-1 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold leading-tight"
              >
                {dish.name}
              </h3>
            </div>
            <span className="text-xl sm:text-2xl font-bold tabular-nums shrink-0">
              {formatPrice(dish.price)}
            </span>
          </div>
        </div>

        {/* Scrollable Details + Customer Reviews & Comment Form */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6">
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs sm:text-sm text-[#64748B] dark:text-[#A8A29E] tabular-nums">
            <button
              type="button"
              onClick={scrollToDishReviews}
              className="inline-flex items-center gap-1.5 font-semibold text-[#1E293B] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer underline decoration-[#EA580C]/40 underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] rounded-sm"
            >
              <Star className="w-4 h-4 fill-[#EA580C] text-[#EA580C]" aria-hidden="true" />
              <span data-testid="modal-review-summary">
                {rating.toFixed(1)} ({reviewCount} reviews)
              </span>
            </button>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              Ready in {dish.prepTime}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5">
              <Flame className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
              {dish.calories}
            </span>
          </div>

          <p className="text-sm sm:text-base text-[#1E293B] dark:text-[#E7E5E4] leading-relaxed">
            {dish.description}
          </p>

          <div>
            <h4 className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] tracking-wide">
              Key Ingredients
            </h4>
            <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#1E293B] dark:text-[#E7E5E4]">
              {dish.ingredients.map((ingredient) => (
                <li key={ingredient} className="flex items-start gap-2">
                  <span className="text-[#15803D] dark:text-[#4ADE80] font-bold" aria-hidden="true">
                    •
                  </span>
                  <span>{ingredient}</span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-sm text-[#64748B] dark:text-[#A8A29E] bg-white dark:bg-[#25211E] rounded-xl p-4 border border-[#1E293B]/8 dark:border-white/10">
            <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
              Chef&apos;s Note:{' '}
            </span>
            {dish.chefNote}
          </p>

          {/* Dish Guest Reviews & Commenting */}
          <div
            ref={reviewsSectionRef}
            className="pt-5 border-t border-[#1E293B]/10 dark:border-white/10 space-y-5"
          >
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2">
                <MessageSquare className="w-4.5 h-4.5 text-[#EA580C]" aria-hidden="true" />
                <span>Guest Reviews &amp; Comments</span>
              </h4>
              <span className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                {comments.length} recent {comments.length === 1 ? 'comment' : 'comments'}
              </span>
            </div>

            {/* Leave a Dish Comment Form */}
            <form
              onSubmit={handleReviewSubmit}
              noValidate
              className="rounded-2xl bg-white dark:bg-[#25211E] border border-[#1E293B]/8 dark:border-white/10 p-4 space-y-3.5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                  Rate &amp; comment on this dish
                </span>

                <div
                  role="radiogroup"
                  aria-label="Select dish star rating"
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
                        aria-label={`${starValue} ${starValue === 1 ? 'star' : 'stars'}`}
                        onClick={() => setSelectedRating(starValue)}
                        className="p-1 rounded-md hover:scale-110 transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
                      >
                        <Star
                          className={`w-4.5 h-4.5 ${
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

              <div className="grid grid-cols-1 gap-3">
                <div>
                  <label
                    htmlFor="dish-review-name"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#A8A29E] mb-1"
                  >
                    Your name
                  </label>
                  <input
                    id="dish-review-name"
                    type="text"
                    value={author}
                    onChange={(event) => {
                      setAuthor(event.target.value);
                      if (formErrors.name) {
                        setFormErrors((prev) => ({ ...prev, name: undefined }));
                      }
                    }}
                    placeholder="e.g. Alex Rivera"
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#161412] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C]"
                  />
                  {formErrors.name && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      {formErrors.name}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="dish-review-comment"
                    className="block text-xs font-medium text-[#64748B] dark:text-[#A8A29E] mb-1"
                  >
                    Your comment
                  </label>
                  <textarea
                    id="dish-review-comment"
                    rows={2}
                    value={commentText}
                    onChange={(event) => {
                      setCommentText(event.target.value);
                      if (formErrors.comment) {
                        setFormErrors((prev) => ({ ...prev, comment: undefined }));
                      }
                    }}
                    placeholder="Share what you loved about the flavor, texture, or portion..."
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#161412] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 dark:placeholder:text-[#A8A29E]/60 focus:outline-none focus:border-[#EA580C] resize-none"
                  />
                  {formErrors.comment && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      {formErrors.comment}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1C1917] dark:bg-[#EA580C] hover:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white text-xs font-semibold px-4 py-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Post Review</span>
                </button>
              </div>
            </form>

            {/* Dish Comments Feed */}
            <div data-testid="dish-comments-list" className="space-y-3">
              {comments.map((entry) => (
                <article
                  key={entry.id}
                  className="rounded-xl bg-white dark:bg-[#25211E] border border-[#1E293B]/6 dark:border-white/8 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                        {entry.author}
                      </span>
                      <span className="text-xs text-[#64748B] dark:text-[#A8A29E] shrink-0">
                        · {entry.createdAt}
                      </span>
                    </div>

                    <div
                      className="flex items-center gap-0.5 text-[#EA580C] shrink-0"
                      aria-label={`${entry.rating} out of 5 stars`}
                    >
                      {Array.from({ length: entry.rating }).map((_, idx) => (
                        <Star key={idx} className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                  </div>

                  <p className="mt-2 text-sm text-[#1E293B] dark:text-[#D6D3D1] leading-relaxed">
                    {entry.comment}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </div>

        {/* Sticky Modal Action Footer */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 bg-white dark:bg-[#161412] border-t border-[#1E293B]/8 dark:border-white/10 flex flex-wrap items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2">
            {quantity > 0 ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-[#1E293B]/15 dark:border-white/15 bg-[#FAF8F5] dark:bg-[#25211E] px-2 py-1">
                <button
                  type="button"
                  onClick={() => onRemove(dish)}
                  aria-label={`Remove one ${dish.name}`}
                  className="w-8 h-8 rounded-full hover:bg-[#1E293B]/8 dark:hover:bg-white/10 text-[#1E293B] dark:text-[#FAF8F5] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="min-w-[24px] text-center text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    onAdd(dish, {
                      x: rect.left + rect.width / 2,
                      y: rect.top + rect.height / 2,
                    });
                  }}
                  aria-label={`Add one more ${dish.name}`}
                  className="w-8 h-8 rounded-full hover:bg-[#1E293B]/8 dark:hover:bg-white/10 text-[#1E293B] dark:text-[#FAF8F5] flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <span className="text-sm text-[#64748B] dark:text-[#A8A29E]">
                Freshly prepared to order
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              onAdd(dish, {
                x: rect.left + rect.width / 2,
                y: rect.top + rect.height / 2,
              });
            }}
            className="btn-shine inline-flex items-center justify-center gap-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold px-6 py-3 text-sm shadow-md hover:scale-[1.02] transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>
              {quantity > 0
                ? `Add Another (${formatPrice(dish.price)})`
                : `Add to Tasting List · ${formatPrice(dish.price)}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
