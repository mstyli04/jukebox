import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { upsertRating } from "@/db/queries/ratings";

export async function POST(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const body = await req.json();
  const { albumId, rating, review } = body as {
    albumId?: string;
    rating?: number;
    review?: string;
  };

  if (!albumId || typeof rating !== "number" || rating < 0.5 || rating > 5) {
    return NextResponse.json({ error: "Invalid albumId or rating" }, { status: 400 });
  }

  const row = await upsertRating({ userId, albumId, rating, review });
  return NextResponse.json({ rating: row });
}
