import React from "react";
import Link from "next/link";
import { getHomepageData } from "@/lib/services/content";
import { HeroCarousel } from "@/components/content/HeroCarousel";
import { ContentRail } from "@/components/content/ContentRail";
import { HomeUserRails } from "@/components/content/HomeUserRails";

export const dynamic = "force-dynamic";

const GENRES = [
  "Action",
  "Adventure",
  "Horror",
  "Thriller",
  "Comedy",
  "Romance",
  "Science Fiction",
  "Fantasy",
  "Documentaries",
  "Animated Movies",
];

const LANGUAGES = [
  { code: "en", label: "English" },
  { code: "ja", label: "Japanese" },
  { code: "ko", label: "Korean" },
  { code: "hi", label: "Hindi" },
  { code: "ta", label: "Tamil" },
  { code: "te", label: "Telugu" },
  { code: "zh", label: "Chinese" },
  { code: "es", label: "Spanish" },
];

const PROVIDERS = [
  "Netflix",
  "Amazon Prime Video",
  "Disney+",
  "Apple TV+",
  "Hulu",
  "HBO Max",
  "Internet Archive",
];

export default async function HomePage() {
  const { featured, rails } = await getHomepageData();
  const allItems = rails.flatMap((r) => r.items);

  return (
    <div className="pb-16">
      <HeroCarousel items={featured} />

      <div className="mx-auto max-w-[1440px] space-y-6 pt-6">
        <HomeUserRails fallbackPool={allItems} />

        {rails.map((rail) => (
          <ContentRail
            key={rail.id}
            title={rail.title}
            subtitle={rail.subtitle}
            items={rail.items}
            ranked={rail.id.startsWith("top-10")}
          />
        ))}

        {/* Browse by Genre, Language & Streaming Provider */}
        <section className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
          <div className="grid gap-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:grid-cols-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Browse by Genre
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {GENRES.map((g) => (
                  <Link
                    key={g}
                    href={`/search?genre=${encodeURIComponent(g)}`}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-red-500/50 hover:bg-red-600/20 hover:text-white"
                  >
                    {g}
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Browse by Language
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {LANGUAGES.map((l) => (
                  <Link
                    key={l.code}
                    href={`/search?language=${encodeURIComponent(l.code)}`}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-red-500/50 hover:bg-red-600/20 hover:text-white"
                  >
                    {l.label}
                  </Link>
                ))}
              </div>
            </div>

            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-zinc-300">
                Browse by Provider
              </h3>
              <div className="mt-3 flex flex-wrap gap-2">
                {PROVIDERS.map((p) => (
                  <Link
                    key={p}
                    href={`/search?provider=${encodeURIComponent(p)}`}
                    className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-red-500/50 hover:bg-red-600/20 hover:text-white"
                  >
                    {p}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
