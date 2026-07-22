import { describe, it, expect } from "vitest";
import { starFillFraction } from "@/components/RatingStars";

describe("starFillFraction", () => {
  it("returns 0 for stars above the rating", () => {
    expect(starFillFraction(2.5, 3)).toBe(0);
  });

  it("returns 1 for stars fully below the rating", () => {
    expect(starFillFraction(4, 1)).toBe(1);
  });

  it("returns 0.5 for a half-filled star", () => {
    expect(starFillFraction(2.5, 2)).toBe(0.5);
  });
});
