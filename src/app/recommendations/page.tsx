import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getRecommendationsForUser } from "@/lib/recommend/engine";
import { Crate, type CrateAlbum } from "@/components/Crate";

export default async function RecommendationsPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const recommended = await getRecommendationsForUser(userId);
  const albums: CrateAlbum[] = recommended.map((a) => ({
    id: a.id,
    title: a.title,
    artist: a.artist,
    releaseYear: a.releaseYear,
    coverUrl: a.coverUrl,
    rating: null,
  }));

  return (
    <main className="recommendations-page">
      <h1>Recommended for you</h1>
      {albums.length === 0 ? (
        <p>Rate a few albums first, and we&apos;ll start recommending things you might like.</p>
      ) : (
        <Crate albums={albums} />
      )}
    </main>
  );
}
