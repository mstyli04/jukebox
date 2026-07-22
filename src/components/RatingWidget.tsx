"use client";

import { useState } from "react";
import { RatingStars } from "./RatingStars";

export function RatingWidget({
  albumId,
  initialRating,
  initialReview,
}: {
  albumId: string;
  initialRating: number;
  initialReview: string;
}) {
  const [review, setReview] = useState(initialReview);
  const [rating, setRating] = useState(initialRating);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function handleSubmit() {
    setStatus("saving");
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ albumId, rating, review }),
      });
      if (!res.ok) throw new Error("Save failed");
      setStatus("saved");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="rating-widget">
      <RatingStars initialRating={rating} onChange={setRating} />
      <textarea
        className="rating-widget__review"
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder="Optional short review"
        maxLength={500}
      />
      <button
        className="rating-widget__submit"
        onClick={handleSubmit}
        disabled={status === "saving"}
      >
        {status === "saving" ? "Saving..." : "Save rating"}
      </button>
      {status === "error" && <p className="rating-widget__error">Couldn't save, try again.</p>}
      {status === "saved" && <p className="rating-widget__saved">Saved.</p>}
    </div>
  );
}
