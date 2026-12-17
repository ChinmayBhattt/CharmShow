"use client";

import React, { useState, useEffect } from "react";
import {
  Play,
  Plus,
  Check,
  Share2,
  Star,
  Clock,
  Calendar,
  Globe,
  ExternalLink,
  Tv,
  Film,
  Sparkles,
} from "lucide-react";
import type { ContentDetails, EpisodeItem, PlaybackSource, SubtitleTrack } from "@/lib/types/content";
import { VideoPlayer } from "@/components/player/VideoPlayer";
import { ContentRail } from "@/components/content/ContentRail";
import { useAuth } from "@/components/providers/AuthProvider";

export function ContentDetailsClient({ details }: { details: ContentDetails }) {
  const { user } = useAuth();
  const [inWatchlist, setInWatchlist] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showPlayer, setShowPlayer] = useState(details.isPlayable && details.playbackSources.length > 0);
  const [authorizedSources, setAuthorizedSources] = useState<PlaybackSource[]>(details.playbackSources);
  const [subtitles, setSubtitles] = useState<SubtitleTrack[]>(details.subtitles);
  const [authError, setAuthError] = useState<string | null>(null);
  const [resumeSec, setResumeSec] = useState(0);

  // Series / Anime state
  const [selectedSeason, setSelectedSeason] = useState(details.seasons?.[0]?.seasonNumber || 1);
  const [episodes, setEpisodes] = useState<EpisodeItem[]>(details.seasons?.[0]?.episodes || []);
  const [activeEpisodeIndex, setActiveEpisodeIndex] = useState(0);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [userRating, setUserRating] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const [wlRes, progRes] = await Promise.all([
          fetch("/api/user/watchlist"),
          fetch(`/api/user/progress?contentId=${encodeURIComponent(details.id)}`),
        ]);
        if (wlRes.ok) {
          const wl = await wlRes.json();
          setInWatchlist(
            (wl.items || []).some((i: { contentId: string }) => i.contentId === details.id)
          );
        }
        if (progRes.ok) {
          const prog = await progRes.json();
          const latest = prog.items?.[0];
          if (latest && latest.positionSec > 5 && latest.percentage < 95) {
            setResumeSec(latest.positionSec);
          }
        }
      } catch {
        // Ignore
      }
    })();
  }, [user, details.id]);

  // Load season episodes dynamically for TMDB TV shows
  useEffect(() => {
    const existing = details.seasons?.find((s) => s.seasonNumber === selectedSeason);
    if (existing?.episodes && existing.episodes.length > 0) {
      setEpisodes(existing.episodes);
      setActiveEpisodeIndex(0);
      return;
    }
    if (!details.seasons || details.seasons.length === 0) return;

    setLoadingEpisodes(true);
    fetch(`/api/content/${encodeURIComponent(details.id)}/episodes?season=${selectedSeason}`)
      .then((r) => r.json())
      .then((d) => {
        setEpisodes(d.episodes || []);
        setActiveEpisodeIndex(0);
      })
      .catch(() => setEpisodes([]))
      .finally(() => setLoadingEpisodes(false));
  }, [selectedSeason, details.id, details.seasons]);

  const handleWatchNow = async () => {
    setAuthError(null);
    const res = await fetch("/api/playback/authorize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentId: details.id }),
    });
    const data = await res.json();
    if (data.authorized && data.sources?.length > 0) {
      setAuthorizedSources(data.sources);
      setSubtitles(data.subtitles || []);
      setShowPlayer(true);

      // Record watch history if signed in
      if (user) {
        fetch("/api/user/history", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contentId: details.id,
            contentType: details.contentType,
            title: details.title,
            posterUrl: details.posterUrl,
          }),
        }).catch(() => {});
      }
    } else {
      setAuthError(data.message || "Direct streaming unavailable for this title.");
    }
  };

  const toggleWatchlist = async () => {
    if (!user) {
      window.location.href = "/login";
      return;
    }
    if (inWatchlist) {
      await fetch(`/api/user/watchlist?contentId=${encodeURIComponent(details.id)}`, {
        method: "DELETE",
      });
      setInWatchlist(false);
    } else {
      await fetch("/api/user/watchlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentId: details.id,
          contentType: details.contentType,
          title: details.title,
          posterUrl: details.posterUrl,
        }),
      });
      setInWatchlist(true);
    }
  };

  const handleRate = async (score: number) => {
    if (!user) {
      window.location.href = "/login";
      return;
    }
    setUserRating(score);
    await fetch("/api/user/ratings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentId: details.id, rating: score }),
    });
  };

  const handleShare = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const currentEpisode = episodes[activeEpisodeIndex];

  return (
    <div className="pb-16">
      {/* Backdrop Header */}
      <div className="relative min-h-[420px] w-full overflow-hidden bg-zinc-950">
        {(details.backdropUrl || details.posterUrl) && (
          <img
            src={details.backdropUrl || details.posterUrl}
            alt={details.title}
            className="absolute inset-0 h-full w-full object-cover opacity-35 blur-sm scale-105"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0a0f] via-[#0a0a0f]/80 to-black/50" />

        <div className="relative z-10 mx-auto flex max-w-7xl flex-col gap-8 px-4 py-10 sm:px-6 md:flex-row lg:px-8">
          <div className="w-48 flex-shrink-0 sm:w-60">
            <div className="aspect-[2/3] overflow-hidden rounded-2xl border border-white/15 bg-zinc-900 shadow-2xl">
              {details.posterUrl ? (
                <img
                  src={details.posterUrl}
                  alt={details.title}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-zinc-600">
                  <Film className="h-12 w-12" />
                </div>
              )}
            </div>
          </div>

          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded bg-red-600 px-2.5 py-0.5 uppercase text-white">
                {details.contentType}
              </span>
              {details.isPlayable ? (
                <span className="rounded bg-emerald-600/90 px-2.5 py-0.5 uppercase text-white">
                  Authorized Stream ({details.licensingStatus.replace("_", " ")})
                </span>
              ) : (
                <span className="rounded bg-zinc-800 px-2.5 py-0.5 uppercase text-zinc-300">
                  Discovery &amp; Provider Links
                </span>
              )}
              {details.ageRating && (
                <span className="rounded border border-white/20 px-2 py-0.5 text-zinc-300">
                  {details.ageRating}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">
              {details.title}
            </h1>
            {details.originalTitle && details.originalTitle !== details.title && (
              <p className="mt-1 text-sm text-zinc-400">{details.originalTitle}</p>
            )}
            {details.tagline && (
              <p className="mt-2 text-sm italic text-zinc-300">&ldquo;{details.tagline}&rdquo;</p>
            )}

            <div className="mt-4 flex flex-wrap items-center gap-4 text-sm text-zinc-300">
              {details.rating > 0 && (
                <span className="flex items-center gap-1 font-semibold text-amber-300">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                  {details.rating.toFixed(1)} / 10
                </span>
              )}
              {details.imdbRating && (
                <span className="rounded bg-amber-500/20 px-2 py-0.5 text-xs font-bold text-amber-300">
                  IMDb {details.imdbRating.toFixed(1)}
                </span>
              )}
              {details.releaseYear && (
                <span className="flex items-center gap-1">
                  <Calendar className="h-4 w-4 text-zinc-400" />
                  {details.releaseYear}
                </span>
              )}
              {details.runtime ? (
                <span className="flex items-center gap-1">
                  <Clock className="h-4 w-4 text-zinc-400" />
                  {details.runtime} min
                </span>
              ) : null}
              <span className="flex items-center gap-1 uppercase">
                <Globe className="h-4 w-4 text-zinc-400" />
                {details.language}
              </span>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {details.genres.map((g) => (
                <span
                  key={g}
                  className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-zinc-300"
                >
                  {g}
                </span>
              ))}
            </div>

            <p className="mt-4 max-w-3xl text-sm leading-relaxed text-zinc-300 sm:text-base">
              {details.description}
            </p>

            {(details.director || details.studio || details.network || details.awards) && (
              <div className="mt-4 space-y-1 text-xs text-zinc-400">
                {details.director && <p><strong className="text-zinc-200">Director:</strong> {details.director}</p>}
                {details.studio && <p><strong className="text-zinc-200">Studio:</strong> {details.studio}</p>}
                {details.network && <p><strong className="text-zinc-200">Network:</strong> {details.network}</p>}
                {details.awards && <p><strong className="text-zinc-200">Awards:</strong> {details.awards}</p>}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {details.isPlayable && (
                <button
                  onClick={handleWatchNow}
                  className="flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-600/30 transition hover:bg-red-500"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{resumeSec > 10 ? "Resume Watching" : "Watch Now"}</span>
                </button>
              )}

              <button
                onClick={toggleWatchlist}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
              >
                {inWatchlist ? <Check className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4" />}
                <span>{inWatchlist ? "In Watchlist" : "Add to Watchlist"}</span>
              </button>

              <button
                onClick={handleShare}
                className="flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-zinc-200 transition hover:bg-white/15"
              >
                <Share2 className="h-4 w-4" />
                <span>{copied ? "Link Copied!" : "Share"}</span>
              </button>

              <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                <span className="mr-1 text-xs text-zinc-400">Rate:</span>
                {[2, 4, 6, 8, 10].map((val) => (
                  <button
                    key={val}
                    onClick={() => handleRate(val)}
                    title={`Rate ${val}/10`}
                    className={`p-1 transition ${
                      userRating >= val ? "text-amber-400" : "text-zinc-600 hover:text-amber-300"
                    }`}
                  >
                    <Star className="h-4 w-4 fill-current" />
                  </button>
                ))}
              </div>
            </div>

            {authError && (
              <p className="mt-3 text-sm text-amber-400">{authError}</p>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto max-w-7xl space-y-10 px-4 pt-6 sm:px-6 lg:px-8">
        {/* Authorized Video Player */}
        {showPlayer && authorizedSources.length > 0 ? (
          <section>
            <h2 className="mb-3 text-lg font-bold text-white">
              Now Playing: {details.title}
              {currentEpisode ? ` — S${currentEpisode.seasonNumber}E${currentEpisode.episodeNumber}: ${currentEpisode.title}` : ""}
            </h2>
            <VideoPlayer
              contentId={details.id}
              title={details.title}
              sources={authorizedSources}
              subtitles={subtitles}
              initialPositionSec={resumeSec}
              seasonNumber={currentEpisode?.seasonNumber || 0}
              episodeNumber={currentEpisode?.episodeNumber || 0}
              hasNextEpisode={activeEpisodeIndex < episodes.length - 1}
              onNextEpisode={() => setActiveEpisodeIndex((i) => Math.min(episodes.length - 1, i + 1))}
            />
            {details.licenseName && (
              <p className="mt-2 text-xs text-zinc-400">
                License verified: <span className="text-zinc-200">{details.licenseName}</span>
              </p>
            )}
          </section>
        ) : (
          /* Official Streaming Providers Fallback */
          <section className="rounded-2xl border border-white/10 bg-white/[0.03] p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <h2 className="flex items-center gap-2 text-lg font-bold text-white">
                  <Tv className="h-5 w-5 text-red-500" />
                  <span>Where to Watch Officially</span>
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Direct playback is only enabled for openly licensed or platform-hosted titles.
                  Stream this title legally on official partner platforms:
                </p>
              </div>
            </div>

            {details.streamingProviders && details.streamingProviders.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-3">
                {details.streamingProviders.map((sp, i) => (
                  <a
                    key={`${sp.providerId}-${i}`}
                    href={sp.url || "#"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-white transition hover:border-red-500/50 hover:bg-white/10"
                  >
                    {sp.logoUrl && (
                      <img src={sp.logoUrl} alt={sp.name} className="h-6 w-6 rounded" />
                    )}
                    <div>
                      <p className="leading-none">{sp.name}</p>
                      <p className="mt-0.5 text-[10px] uppercase text-zinc-400">
                        {sp.type} • {sp.region}
                      </p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-zinc-400" />
                  </a>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm text-zinc-400">
                No regional streaming provider links returned yet. Configure TMDB or Watchmode API keys in{" "}
                <code className="rounded bg-white/10 px-1.5 py-0.5 text-xs">.env.local</code> to fetch live availability.
              </p>
            )}
          </section>
        )}

        {/* Official YouTube Trailer */}
        {details.trailerYoutubeId && (
          <section>
            <h2 className="mb-3 text-lg font-bold text-white">Official Trailer</h2>
            <div className="aspect-video max-w-3xl overflow-hidden rounded-2xl border border-white/10 bg-black">
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(details.trailerYoutubeId)}?rel=0`}
                title={`${details.title} Official Trailer`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full"
              />
            </div>
          </section>
        )}

        {/* Seasons & Episodes (Series / Anime) */}
        {details.seasons && details.seasons.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-white">Seasons &amp; Episodes</h2>
                {details.nextAiringAt && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-400">
                    <Sparkles className="h-3.5 w-3.5" />
                    Next episode airs: {new Date(details.nextAiringAt).toLocaleString()}
                  </p>
                )}
              </div>

              <select
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(Number(e.target.value))}
                className="rounded-xl border border-white/15 bg-zinc-900 px-4 py-2 text-sm text-white outline-none"
              >
                {details.seasons.map((s) => (
                  <option key={s.seasonNumber} value={s.seasonNumber}>
                    {s.title} ({s.episodeCount} episodes)
                  </option>
                ))}
              </select>
            </div>

            {loadingEpisodes ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-28 animate-pulse rounded-xl bg-white/5" />
                ))}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {episodes.map((ep, idx) => (
                  <div
                    key={ep.id}
                    onClick={() => setActiveEpisodeIndex(idx)}
                    className={`cursor-pointer overflow-hidden rounded-xl border transition ${
                      idx === activeEpisodeIndex
                        ? "border-red-500 bg-red-500/10"
                        : "border-white/10 bg-white/[0.03] hover:bg-white/[0.07]"
                    }`}
                  >
                    {ep.thumbnailUrl && (
                      <img
                        src={ep.thumbnailUrl}
                        alt={ep.title}
                        className="h-36 w-full object-cover"
                      />
                    )}
                    <div className="p-3">
                      <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Episode {ep.episodeNumber}</span>
                        {ep.releaseDate && <span>{ep.releaseDate}</span>}
                      </div>
                      <h3 className="mt-1 truncate text-sm font-semibold text-white">
                        {ep.title}
                      </h3>
                      {ep.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                          {ep.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Cast & Crew */}
        {details.cast.length > 0 && (
          <section>
            <h2 className="mb-3 text-lg font-bold text-white">Cast &amp; Characters</h2>
            <div className="no-scrollbar flex gap-4 overflow-x-auto pb-2">
              {details.cast.map((member) => (
                <div key={member.id} className="w-28 flex-shrink-0 text-center">
                  <div className="mx-auto h-24 w-24 overflow-hidden rounded-full border border-white/15 bg-zinc-900">
                    {member.profileUrl ? (
                      <img
                        src={member.profileUrl}
                        alt={member.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                        {member.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 truncate text-xs font-semibold text-white">{member.name}</p>
                  {member.character && (
                    <p className="truncate text-[11px] text-zinc-400">{member.character}</p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Related Content */}
      {details.related.length > 0 && (
        <div className="mx-auto mt-10 max-w-[1440px]">
          <ContentRail title="Related &amp; Similar Titles" items={details.related} />
        </div>
      )}
    </div>
  );
}
