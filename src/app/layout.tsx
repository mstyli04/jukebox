import { ClerkProvider, Show, SignInButton, UserButton } from "@clerk/nextjs";
import Link from "next/link";
import "./globals.css";

export const metadata = {
  title: "Jukebox",
  description: "Rate albums. Discover what's next.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>
          <header className="site-header">
            <div className="site-header__inner">
              <Link href="/" className="site-header__logo">
                Jukebox
              </Link>
              <nav className="site-header__nav">
                <Show when="signed-in">
                  <Link href="/search">Search</Link>
                  <Link href="/crate">My Crate</Link>
                  <Link href="/recommendations">Recommendations</Link>
                  <UserButton />
                </Show>
                <Show when="signed-out">
                  <SignInButton />
                </Show>
              </nav>
            </div>
          </header>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
