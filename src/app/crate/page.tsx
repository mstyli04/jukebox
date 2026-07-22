import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { getUserRatings } from "@/db/queries/ratings";
import { Crate, type CrateAlbum } from "@/components/Crate";

export default async function CratePage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const rows = await getUserRatings(userId);
  const albums: CrateAlbum[] = rows.map(({ rating, album }) => ({
    id: album.id,
    title: album.title,
    artist: album.artist,
    releaseYear: album.releaseYear,
    coverUrl: album.coverUrl,
    rating: Number(rating.rating),
  }));

  return (
    <main className="crate-page">
      <h1>My Crate</h1>
      {albums.length === 0 ? (
        <p>You haven&apos;t rated any albums yet. Search for one to get started.</p>
      ) : (
        <Crate albums={albums} />
      )}
    </main>
  );
}
