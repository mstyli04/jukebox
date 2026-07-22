export type RatedAlbum = {
  albumId: string;
  genres: string[];
  rating: number;
};

export type CandidateAlbum = {
  albumId: string;
  genres: string[];
};

export function genreOverlapScore(candidateGenres: string[], ratedGenres: string[]): number {
  if (candidateGenres.length === 0 || ratedGenres.length === 0) return 0;
  const ratedSet = new Set(ratedGenres);
  const overlap = candidateGenres.filter((g) => ratedSet.has(g)).length;
  const union = new Set([...candidateGenres, ...ratedGenres]).size;
  return overlap / union;
}

export function scoreCandidate(candidate: CandidateAlbum, userRatings: RatedAlbum[]): number {
  let total = 0;
  for (const rated of userRatings) {
    const overlap = genreOverlapScore(candidate.genres, rated.genres);
    const weight = rated.rating / 5;
    total += overlap * weight;
  }
  return total;
}

export function rankCandidates(
  candidates: CandidateAlbum[],
  userRatings: RatedAlbum[]
): Array<{ albumId: string; score: number }> {
  const ratedIds = new Set(userRatings.map((r) => r.albumId));
  return candidates
    .filter((c) => !ratedIds.has(c.albumId))
    .map((c) => ({ albumId: c.albumId, score: scoreCandidate(c, userRatings) }))
    .sort((a, b) => b.score - a.score);
}
