import { notFound } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { getAlbumById } from "@/db/queries/albums";
import { getAlbumAverageRating, getUserRatingForAlbum } from "@/db/queries/ratings";
import { RatingWidget } from "@/components/RatingWidget";

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const album = await getAlbumById(id);
  if (!album) notFound();

  const avgRating = await getAlbumAverageRating(id);
  const { userId } = await auth();
  const userRating = userId ? await getUserRatingForAlbum(userId, id) : null;

  return (
    <main className="album-page">
      {album.coverUrl && (
        <img src={album.coverUrl} alt={album.title} className="album-page__cover" />
      )}
      <h1 className="album-page__title">{album.title}</h1>
      <p className="album-page__artist">
        {album.artist} · {album.releaseYear ?? "Unknown year"}
      </p>
      <p className="album-page__avg-rating">
        {avgRating !== null
          ? `Community average: ${avgRating.toFixed(1)}`
          : "Not yet rated"}
      </p>
      {userId ? (
        <RatingWidget
          albumId={album.id}
          initialRating={userRating ? Number(userRating.rating) : 0}
          initialReview={userRating?.review ?? ""}
        />
      ) : (
        <p className="album-page__signin-prompt">Sign in to rate this album.</p>
      )}
    </main>
  );
}
