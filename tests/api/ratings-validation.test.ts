import { describe, it, expect } from "vitest";
import { isValidRating } from "@/lib/ratings-validation";

describe("isValidRating", () => {
  it("accepts valid half-star values", () => {
    expect(isValidRating(0.5)).toBe(true);
    expect(isValidRating(1)).toBe(true);
    expect(isValidRating(1.5)).toBe(true);
    expect(isValidRating(2)).toBe(true);
    expect(isValidRating(2.5)).toBe(true);
    expect(isValidRating(3)).toBe(true);
    expect(isValidRating(3.5)).toBe(true);
    expect(isValidRating(4)).toBe(true);
    expect(isValidRating(4.5)).toBe(true);
    expect(isValidRating(5)).toBe(true);
  });

  it("rejects out-of-range values", () => {
    expect(isValidRating(0)).toBe(false);
    expect(isValidRating(0.25)).toBe(false);
    expect(isValidRating(5.5)).toBe(false);
    expect(isValidRating(6)).toBe(false);
    expect(isValidRating(-1)).toBe(false);
  });

  it("rejects non-half-step values", () => {
    expect(isValidRating(1.37)).toBe(false);
    expect(isValidRating(2.2)).toBe(false);
    expect(isValidRating(3.33)).toBe(false);
    expect(isValidRating(4.75)).toBe(false);
  });

  it("rejects non-numbers", () => {
    expect(isValidRating("3")).toBe(false);
    expect(isValidRating("3.5")).toBe(false);
    expect(isValidRating(null)).toBe(false);
    expect(isValidRating(undefined)).toBe(false);
    expect(isValidRating({})).toBe(false);
    expect(isValidRating([])).toBe(false);
  });
});
