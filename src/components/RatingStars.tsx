"use client";

import { useState } from "react";

const STAR_COUNT = 5;

export function starFillFraction(displayRating: number, starIndex: number): number {
  return Math.min(Math.max(displayRating - starIndex, 0), 1);
}

export function RatingStars({
  initialRating = 0,
  onChange,
}: {
  initialRating?: number;
  onChange: (rating: number) => void;
}) {
  const [rating, setRating] = useState(initialRating);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const displayRating = hoverRating ?? rating;

  function handleClick(starIndex: number, half: "left" | "right") {
    const value = half === "left" ? starIndex + 0.5 : starIndex + 1;
    setRating(value);
    onChange(value);
  }

  return (
    <div className="rating-stars" onMouseLeave={() => setHoverRating(null)}>
      {Array.from({ length: STAR_COUNT }, (_, i) => i).map((starIndex) => (
        <span key={starIndex} className="rating-stars__star">
          <span
            className="rating-stars__half rating-stars__half--left"
            onMouseEnter={() => setHoverRating(starIndex + 0.5)}
            onClick={() => handleClick(starIndex, "left")}
          />
          <span
            className="rating-stars__half rating-stars__half--right"
            onMouseEnter={() => setHoverRating(starIndex + 1)}
            onClick={() => handleClick(starIndex, "right")}
          />
          <span
            className="rating-stars__fill"
            style={{ width: `${starFillFraction(displayRating, starIndex) * 100}%` }}
          />
        </span>
      ))}
    </div>
  );
}
