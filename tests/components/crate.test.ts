import { describe, it, expect } from "vitest";
import { renderStars } from "@/components/Crate";

describe("renderStars", () => {
  it("renders a full 5-star rating", () => {
    expect(renderStars(5)).toBe("★★★★★");
  });

  it("renders a half-star rating", () => {
    expect(renderStars(4.5)).toBe("★★★★⯨");
  });

  it("renders a rating with empty stars", () => {
    expect(renderStars(3)).toBe("★★★☆☆");
  });
});
