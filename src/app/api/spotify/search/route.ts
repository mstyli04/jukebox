import { NextRequest, NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { searchAlbums } from "@/lib/spotify/search";
import { upsertAlbum } from "@/db/queries/albums";

export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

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
