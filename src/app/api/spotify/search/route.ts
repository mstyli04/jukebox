import { NextRequest, NextResponse } from "next/server";
import { searchAlbums } from "@/lib/spotify/search";
import { upsertAlbum } from "@/db/queries/albums";

export async function GET(req: NextRequest) {
  const query = req.nextUrl.searchParams.get("q");
  if (!query || query.trim().length === 0) {
    return NextResponse.json(
      { error: "Missing query parameter 'q'" },
      { status: 400 }
    );
  }

  try {
    const results = await searchAlbums(query);
    const upserted = await Promise.all(results.map(upsertAlbum));
    return NextResponse.json({ albums: upserted });
  } catch (err) {
    console.error("Spotify search failed:", err);
    return NextResponse.json(
      { error: "Couldn't reach the catalog, try again." },
      { status: 502 }
    );
  }
}
