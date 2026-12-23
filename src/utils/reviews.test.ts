import test from 'node:test';
import assert from 'node:assert/strict';
import type { DishComment, GuestReview } from '../data/restaurantData';
import {
  computeDishRatingSummary,
  computeOverallGuestRating,
  prependDishComment,
  prependGuestReview,
  validateReviewInput,
} from './reviews';

test('validateReviewInput rejects empty or too-short fields', () => {
  const invalid = validateReviewInput({ name: ' ', comment: 'good', rating: 0 });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.comment);
  assert.ok(invalid.errors.rating);

  const valid = validateReviewInput({
    name: 'Alex Chen',
    comment: 'Crisp wood-fired crust and quick delivery.',
    rating: 5,
  });
  assert.equal(valid.valid, true);
  assert.deepEqual(valid.errors, {});
});

test('computeDishRatingSummary visibly updates average according to given star rating', () => {
  const seedComments: DishComment[] = [
    {
      id: 'c1',
      dishId: 'calabrian-diavola-pizza',
      author: 'Elena',
      rating: 5,
      comment: 'Loved the hot honey drizzle!',
      createdAt: 'Yesterday',
    },
    {
      id: 'c2',
      dishId: 'calabrian-diavola-pizza',
      author: 'Samir',
      rating: 5,
      comment: 'Great crust.',
      createdAt: '4 days ago',
    },
  ];

  const oneStarAdded: DishComment = {
    id: 'c3',
    dishId: 'calabrian-diavola-pizza',
    author: 'Alex',
    rating: 2,
    comment: 'A bit too spicy for me.',
    createdAt: 'Just now',
  };

  const summary = computeDishRatingSummary(
    4.9,
    542,
    [oneStarAdded, ...seedComments],
    1,
  );
  assert.equal(summary.reviewCount, 543);
  assert.equal(summary.rating, 4.0);
});

test('prependDishComment adds new comment at top without mutating input', () => {
  const initial: Record<string, DishComment[]> = {
    'calabrian-diavola-pizza': [
      {
        id: 'old',
        dishId: 'calabrian-diavola-pizza',
        author: 'Sam',
        rating: 5,
        comment: 'Delicious crust.',
        createdAt: 'Yesterday',
      },
    ],
  };

  const created: DishComment = {
    id: 'new',
    dishId: 'calabrian-diavola-pizza',
    author: 'Maya',
    rating: 5,
    comment: 'Best pizza in the city.',
    createdAt: 'Just now',
  };

  const next = prependDishComment(initial, 'calabrian-diavola-pizza', created);
  assert.equal(next['calabrian-diavola-pizza'].length, 2);
  assert.equal(next['calabrian-diavola-pizza'][0].id, 'new');
  assert.equal(initial['calabrian-diavola-pizza'].length, 1);
});

test('computeOverallGuestRating updates visibly for both high and low user star ratings', () => {
  const baseReviews: GuestReview[] = [
    {
      id: 'r1',
      name: 'Maya',
      role: 'Guest',
      visitContext: 'Dine-In',
      rating: 5,
      quote: 'Wonderful dinner.',
      dishOrdered: 'Risotto',
    },
    {
      id: 'r2',
      name: 'Devon',
      role: 'Guest',
      visitContext: 'Catering',
      rating: 5,
      quote: 'Great platters.',
      dishOrdered: 'Pizza',
    },
    {
      id: 'r3',
      name: 'Priya',
      role: 'Guest',
      visitContext: 'Delivery',
      rating: 4,
      quote: 'Warm and quick.',
      dishOrdered: 'Burrata',
    },
  ];

  assert.deepEqual(computeOverallGuestRating(baseReviews), {
    average: 4.7,
    totalCount: 3,
  });

  const fiveStar = prependGuestReview(baseReviews, {
    ...baseReviews[0],
    id: 'r4',
    rating: 5,
  });
  assert.deepEqual(computeOverallGuestRating(fiveStar), {
    average: 4.8,
    totalCount: 4,
  });

  const twoStar = prependGuestReview(baseReviews, {
    ...baseReviews[0],
    id: 'r5',
    rating: 2,
  });
  assert.deepEqual(computeOverallGuestRating(twoStar), {
    average: 4.0,
    totalCount: 4,
  });

  const oneStar = prependGuestReview(baseReviews, {
    ...baseReviews[0],
    id: 'r6',
    rating: 1,
  });
  assert.deepEqual(computeOverallGuestRating(oneStar), {
    average: 3.8,
    totalCount: 4,
  });
});
