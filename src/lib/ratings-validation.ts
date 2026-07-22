/**
 * Validates that a rating is a valid half-star value in range [0.5, 5.0].
 * Half-star increments means the rating * 2 must be an integer.
 */
export function isValidRating(rating: unknown): rating is number {
  return (
    typeof rating === "number" &&
    rating >= 0.5 &&
    rating <= 5 &&
    Number.isInteger(rating * 2)
  );
}
