import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const artist = req.nextUrl.searchParams.get("artist");
  const title = req.nextUrl.searchParams.get("title");

  if (!artist || !title) {
    return NextResponse.json(
      { error: "Missing artist or title" },
      { status: 400 }
    );
  }

  try {
    const url = new URL("https://itunes.apple.com/search");
    url.searchParams.set("term", `${artist} ${title}`);
    url.searchParams.set("entity", "song");
    url.searchParams.set("limit", "1");

    const res = await fetch(url);
    if (!res.ok) {
      return NextResponse.json({ previewUrl: null });
    }

    const data = await res.json();
    const previewUrl: string | null = data.results?.[0]?.previewUrl ?? null;
    return NextResponse.json({ previewUrl });
  } catch (err) {
    console.error("iTunes preview lookup failed:", err);
    return NextResponse.json({ previewUrl: null });
  }
}
