"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

type SearchResultAlbum = {
  id: string;
  title: string;
  artist: string;
  releaseYear: number | null;
  coverUrl: string | null;
};

export function SearchBar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResultAlbum[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function handleSearch(e: FormEvent) {
    e.preventDefault();
    if (!query.trim()) return;
    setStatus("loading");
    try {
      const res = await fetch(`/api/spotify/search?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("Search failed");
      const data = await res.json();
      setResults(data.albums);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }

  return (
    <div className="search-bar">
      <form onSubmit={handleSearch}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search albums or artists"
        />
        <button type="submit" disabled={status === "loading"}>
          {status === "loading" ? "Searching..." : "Search"}
        </button>
      </form>
      {status === "error" && <p>Couldn&apos;t reach the catalog, try again.</p>}
      <ul className="search-bar__results">
        {results.map((album) => (
          <li key={album.id}>
            <Link href={`/album/${album.id}`}>
              {album.coverUrl && (
                <img src={album.coverUrl} alt={album.title} width={48} height={48} />
              )}
              <span>
                {album.title} — {album.artist} ({album.releaseYear ?? "?"})
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
