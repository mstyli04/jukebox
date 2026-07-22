import { describe, it, expect } from "vitest";
import { genreOverlapScore, scoreCandidate, rankCandidates } from "@/lib/recommend/score";

describe("genreOverlapScore", () => {
  it("returns 0 when there is no overlap", () => {
    expect(genreOverlapScore(["dream pop"], ["techno"])).toBe(0);
  });

  it("returns 1 when genre lists are identical", () => {
    expect(genreOverlapScore(["dream pop", "shoegaze"], ["dream pop", "shoegaze"])).toBe(1);
  });

  it("returns a partial score for partial overlap", () => {
    expect(genreOverlapScore(["dream pop", "shoegaze"], ["dream pop", "techno"])).toBeCloseTo(1 / 3);
  });

  it("returns 0 when either genre list is empty", () => {
    expect(genreOverlapScore([], ["dream pop"])).toBe(0);
    expect(genreOverlapScore(["dream pop"], [])).toBe(0);
  });
});

describe("scoreCandidate", () => {
  it("weights genre overlap by the user's rating", () => {
    const candidate = { albumId: "c1", genres: ["dream pop"] };
    const userRatings = [
      { albumId: "r1", genres: ["dream pop"], rating: 5 },
      { albumId: "r2", genres: ["techno"], rating: 5 },
    ];
    expect(scoreCandidate(candidate, userRatings)).toBe(1);
  });

  it("gives a lower-rated match a smaller contribution", () => {
    const candidate = { albumId: "c1", genres: ["dream pop"] };
    const userRatings = [{ albumId: "r1", genres: ["dream pop"], rating: 2.5 }];
    expect(scoreCandidate(candidate, userRatings)).toBe(0.5);
  });
});

describe("rankCandidates", () => {
  it("excludes albums the user has already rated", () => {
    const userRatings = [{ albumId: "already-rated", genres: ["dream pop"], rating: 5 }];
    const candidates = [
      { albumId: "already-rated", genres: ["dream pop"] },
      { albumId: "new-album", genres: ["dream pop"] },
    ];
    const ranked = rankCandidates(candidates, userRatings);
    expect(ranked).toHaveLength(1);
    expect(ranked[0].albumId).toBe("new-album");
  });

  it("sorts candidates by descending score", () => {
    const userRatings = [{ albumId: "r1", genres: ["dream pop", "shoegaze"], rating: 5 }];
    const candidates = [
      { albumId: "low", genres: ["techno"] },
      { albumId: "high", genres: ["dream pop", "shoegaze"] },
    ];
    const ranked = rankCandidates(candidates, userRatings);
    expect(ranked.map((r) => r.albumId)).toEqual(["high", "low"]);
  });
});
