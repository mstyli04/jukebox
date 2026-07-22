import Link from "next/link";
import { Show } from "@clerk/nextjs";

export default function HomePage() {
  return (
    <main className="home-page">
      <h1 className="home-page__title">Jukebox</h1>
      <p className="home-page__tagline">Rate what you&apos;ve heard. Discover what&apos;s next.</p>
      <div className="home-page__actions">
        <Show when="signed-out">
          <Link href="/sign-up">Create an account</Link>
          <Link href="/sign-in">Sign in</Link>
        </Show>
        <Show when="signed-in">
          <Link href="/search">Search albums</Link>
          <Link href="/crate">My Crate</Link>
          <Link href="/recommendations">Recommendations</Link>
        </Show>
      </div>
    </main>
  );
}
