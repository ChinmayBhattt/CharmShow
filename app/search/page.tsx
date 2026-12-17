"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, SlidersHorizontal, TrendingUp, History, X } from "lucide-react";
import type { UnifiedContent } from "@/lib/types/content";
import { ContentCard } from "@/components/content/ContentCard";

const TRENDING_SEARCHES = [
  "Cyberpunk",
  "Night of the Living Dead",
  "Attack on Titan",
  "Inception",
  "Spirited Away",
  "Sherlock",
];

function SearchPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const [query, setQuery] = useState(searchParams.get("q") || "");
  const [contentType, setContentType] = useState(searchParams.get("type") || "all");
  const [genre, setGenre] = useState(searchParams.get("genre") || "");
  const [year, setYear] = useState(searchParams.get("year") || "");
  const [language, setLanguage] = useState(searchParams.get("language") || "");
  const [minRating, setMinRating] = useState(searchParams.get("minRating") || "");
  const [provider, setProvider] = useState(searchParams.get("provider") || "");
  const [playableOnly, setPlayableOnly] = useState(searchParams.get("playableOnly") === "true");

  const [results, setResults] = useState<UnifiedContent[]>([]);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("charmshow_search_history") || "[]");
      if (Array.isArray(saved)) setHistory(saved);
    } catch {
      // Ignore
    }
  }, []);

  const runSearch = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (contentType && contentType !== "all") params.set("type", contentType);
    if (genre.trim()) params.set("genre", genre.trim());
    if (year.trim()) params.set("year", year.trim());
    if (language.trim()) params.set("language", language.trim());
    if (minRating.trim()) params.set("minRating", minRating.trim());
    if (provider.trim()) params.set("provider", provider.trim());
    if (playableOnly) params.set("playableOnly", "true");

    try {
      const res = await fetch(`/api/search?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.results || []);
      }
    } catch {
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, [query, contentType, genre, year, language, minRating, provider, playableOnly]);

  useEffect(() => {
    const timer = setTimeout(() => {
      runSearch();
    }, 250);
    return () => clearTimeout(timer);
  }, [runSearch]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      const next = [query.trim(), ...history.filter((h) => h !== query.trim())].slice(0, 8);
      setHistory(next);
      localStorage.setItem("charmshow_search_history", JSON.stringify(next));
    }
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (contentType !== "all") params.set("type", contentType);
    if (genre) params.set("genre", genre);
    if (playableOnly) params.set("playableOnly", "true");
    router.replace(`/search?${params.toString()}`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
          Unified Entertainment Search
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Search across TMDB, AniList, Jikan, TVmaze, Internet Archive, and CharmShow&apos;s catalog.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mb-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, anime, series, documentaries..."
            className="w-full rounded-xl border border-white/15 bg-white/5 py-3 pl-12 pr-4 text-sm text-white placeholder-zinc-400 outline-none focus:border-red-500"
          />
        </div>
        <button
          type="submit"
          className="rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white transition hover:bg-red-500"
        >
          Search
        </button>
      </form>

      {/* Filters */}
      <div className="mb-6 grid gap-3 rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:grid-cols-2 lg:grid-cols-6">
        <select
          value={contentType}
          onChange={(e) => setContentType(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
        >
          <option value="all">All Types</option>
          <option value="movie">Movies</option>
          <option value="anime">Anime</option>
          <option value="series">Web Series</option>
          <option value="tv">TV Shows</option>
          <option value="documentary">Documentaries</option>
        </select>

        <input
          type="text"
          value={genre}
          onChange={(e) => setGenre(e.target.value)}
          placeholder="Genre (e.g. Action, Horror)"
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
        />

        <input
          type="number"
          value={year}
          onChange={(e) => setYear(e.target.value)}
          placeholder="Release Year"
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
        />

        <input
          type="text"
          value={language}
          onChange={(e) => setLanguage(e.target.value)}
          placeholder="Language (en, ja, hi, ko)"
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
        />

        <select
          value={minRating}
          onChange={(e) => setMinRating(e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-white outline-none"
        >
          <option value="">Any Rating</option>
          <option value="6">6.0+ Rating</option>
          <option value="7">7.0+ Rating</option>
          <option value="8">8.0+ Rating</option>
        </select>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-xs text-zinc-200">
          <input
            type="checkbox"
            checked={playableOnly}
            onChange={(e) => setPlayableOnly(e.target.checked)}
            className="accent-red-600"
          />
          <span>Playable Streams Only</span>
        </label>
      </div>

      {/* Trending & History chips */}
      <div className="mb-8 flex flex-wrap items-center gap-4 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1 font-semibold text-zinc-400">
            <TrendingUp className="h-3.5 w-3.5 text-red-400" />
            Trending:
          </span>
          {TRENDING_SEARCHES.map((t) => (
            <button
              key={t}
              onClick={() => setQuery(t)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-zinc-300 hover:bg-white/15"
            >
              {t}
            </button>
          ))}
        </div>

        {history.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1 font-semibold text-zinc-400">
              <History className="h-3.5 w-3.5" />
              Recent:
            </span>
            {history.map((h) => (
              <button
                key={h}
                onClick={() => setQuery(h)}
                className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-zinc-300 hover:bg-white/15"
              >
                {h}
              </button>
            ))}
            <button
              onClick={() => {
                setHistory([]);
                localStorage.removeItem("charmshow_search_history");
              }}
              className="text-zinc-500 hover:text-zinc-300"
              title="Clear history"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Results */}
      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="aspect-[2/3] animate-pulse rounded-xl bg-white/5" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-12 text-center">
          <SlidersHorizontal className="mx-auto mb-3 h-10 w-10 text-zinc-600" />
          <p className="text-base font-semibold text-zinc-200">No matching titles found</p>
          <p className="mt-1 text-xs text-zinc-400">
            Try broadening your filters or searching another title.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {results.map((item) => (
            <ContentCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-12 text-sm text-zinc-400">
          Loading search...
        </div>
      }
    >
      <SearchPageInner />
    </Suspense>
  );
}
