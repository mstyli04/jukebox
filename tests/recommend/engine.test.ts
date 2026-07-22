import { describe, it, expect } from "vitest";
import { topGenresFromRatings } from "@/lib/recommend/engine";

describe("topGenresFromRatings", () => {
  it("ranks genres by total rating weight, not just frequency", () => {
    const userRatings = [
      { albumId: "a", genres: ["dream pop"], rating: 5 },
      { albumId: "b", genres: ["techno"], rating: 1 },
      { albumId: "c", genres: ["techno"], rating: 1 },
    ];
    expect(topGenresFromRatings(userRatings)).toEqual(["dream pop", "techno"]);
  });

  it("limits to the top 3 genres", () => {
    const userRatings = [
      { albumId: "a", genres: ["g1"], rating: 5 },
      { albumId: "b", genres: ["g2"], rating: 4 },
      { albumId: "c", genres: ["g3"], rating: 3 },
      { albumId: "d", genres: ["g4"], rating: 2 },
    ];
    expect(topGenresFromRatings(userRatings)).toHaveLength(3);
  });
});
