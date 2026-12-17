import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { Navbar } from "@/components/layout/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CharmShow — Discover & Stream Movies, Anime, Series & Documentaries",
  description:
    "Production-grade OTT discovery and authorized streaming platform powered by Appwrite, Next.js, TMDB, AniList, TVmaze, and Internet Archive.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen bg-[#0a0a0f] text-zinc-100 antialiased`}
      >
        <AuthProvider>
          <Navbar />
          <main className="min-h-[calc(100vh-4rem)]">{children}</main>
          <footer className="border-t border-white/10 bg-black/50 py-10 text-center text-xs text-zinc-500">
            <div className="mx-auto max-w-7xl px-4">
              <p className="font-medium text-zinc-300">
                CharmShow OTT Platform — Authorized Streaming &amp; Multi-Provider Entertainment Discovery
              </p>
              <p className="mt-2">
                Metadata &amp; discovery powered by TMDB, AniList, Jikan, TVmaze, OMDb, Watchmode, YouTube, and Internet Archive.
                Only verified openly-licensed or authorized streams are played directly.
              </p>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
