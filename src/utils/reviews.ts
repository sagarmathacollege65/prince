import type { DishComment, GuestReview } from '../data/restaurantData';

export interface ReviewValidationResult {
  valid: boolean;
  errors: {
    name?: string;
    comment?: string;
    rating?: string;
  };
}

export function validateReviewInput(input: {
  name: string;
  comment: string;
  rating: number;
}): ReviewValidationResult {
  const errors: ReviewValidationResult['errors'] = {};
  const trimmedName = input.name.trim();
  const trimmedComment = input.comment.trim();

  if (trimmedName.length < 2) {
    errors.name = 'Please enter your name (at least 2 characters).';
  }
  if (trimmedComment.length < 8) {
    errors.comment = 'Please write a short comment (at least 8 characters).';
  }
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) {
    errors.rating = 'Please select a star rating from 1 to 5.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function computeDishRatingSummary(
  baseRating: number,
  baseCount: number,
  allDishComments: DishComment[],
  addedCount: number,
): { rating: number; reviewCount: number } {
  const reviewCount = baseCount + addedCount;
  if (allDishComments.length === 0) {
    return { rating: baseRating, reviewCount };
  }

  const sum = allDishComments.reduce((acc, item) => acc + item.rating, 0);
  const average = Math.round((sum / allDishComments.length) * 10) / 10;

  return {
    rating: average,
    reviewCount,
  };
}

export function prependDishComment(
  commentsByDish: Record<string, DishComment[]>,
  dishId: string,
  newComment: DishComment,
): Record<string, DishComment[]> {
  const existing = commentsByDish[dishId] ?? [];
  return {
    ...commentsByDish,
    [dishId]: [newComment, ...existing],
  };
}

export function prependGuestReview(
  reviews: GuestReview[],
  newReview: GuestReview,
): GuestReview[] {
  return [newReview, ...reviews];
}

export function computeOverallGuestRating(
  allReviews: GuestReview[],
): { average: number; totalCount: number } {
  if (allReviews.length === 0) {
    return { average: 0, totalCount: 0 };
  }
  const sum = allReviews.reduce((acc, review) => acc + review.rating, 0);
  return {
    average: Math.round((sum / allReviews.length) * 10) / 10,
    totalCount: allReviews.length,
  };
}
