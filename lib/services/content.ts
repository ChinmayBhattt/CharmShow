import { Query } from "node-appwrite";
import { APPWRITE_CONFIG, isAppwriteConfigured } from "@/lib/appwrite/config";
import { createAdminClient } from "@/lib/appwrite/server";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { anilistProvider } from "@/lib/providers/anilist";
import { jikanProvider } from "@/lib/providers/jikan";
import { omdbProvider } from "@/lib/providers/omdb";
import { watchmodeProvider } from "@/lib/providers/watchmode";
import { tvmazeProvider } from "@/lib/providers/tvmaze";
import { youtubeProvider } from "@/lib/providers/youtube";
import { internetArchiveProvider } from "@/lib/providers/internet-archive";
import type {
  CategoryRail,
  ContentDetails,
  ContentType,
  LicensingStatus,
  PlaybackSource,
  SearchFilters,
  SubtitleTrack,
  UnifiedContent,
} from "@/lib/types/content";

export function deduplicateContent(items: UnifiedContent[]): UnifiedContent[] {
  const map = new Map<string, UnifiedContent>();
  for (const item of items) {
    const normTitle = item.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .trim();
    const key = `${normTitle}:${item.releaseYear || "na"}:${item.contentType}`;
    const existing = map.get(key);
    if (!existing) {
      map.set(key, item);
    } else if (item.isPlayable && !existing.isPlayable) {
      map.set(key, item);
    }
  }
  return Array.from(map.values());
}

function mapCatalogRow(row: Record<string, unknown>): UnifiedContent {
  let externalIds = {};
  try {
    if (typeof row.externalIds === "string") {
      externalIds = JSON.parse(row.externalIds);
    }
  } catch {
    externalIds = {};
  }

  let streamingProviders = undefined;
  try {
    if (typeof row.providerInfo === "string") {
      streamingProviders = JSON.parse(row.providerInfo);
    }
  } catch {
    streamingProviders = undefined;
  }

  const releaseDate = typeof row.releaseDate === "string" ? row.releaseDate : undefined;

  return {
    id: String(row.internalId || row.$id),
    sourceProvider: "appwrite",
    externalIds,
    contentType: (row.contentType as ContentType) || "movie",
    title: String(row.title || "Untitled"),
    originalTitle: typeof row.originalTitle === "string" ? row.originalTitle : undefined,
    description: String(row.description || ""),
    posterUrl: typeof row.posterUrl === "string" ? row.posterUrl : undefined,
    backdropUrl: typeof row.backdropUrl === "string" ? row.backdropUrl : undefined,
    releaseDate,
    releaseYear: releaseDate ? Number(releaseDate.slice(0, 4)) || undefined : undefined,
    genres: Array.isArray(row.genres) ? (row.genres as string[]) : [],
    language: String(row.language || "en"),
    rating: Number(row.rating || 0),
    runtime: typeof row.runtime === "number" ? row.runtime : undefined,
    ageRating: typeof row.ageRating === "string" ? row.ageRating : "PG-13",
    isPlayable: Boolean(row.isPlayable),
    isFeatured: Boolean(row.isFeatured),
    isPremium: Boolean(row.isPremium),
    licensingStatus: (row.licensingStatus as LicensingStatus) || "metadata_only",
    streamingProviders,
  };
}

export async function getCatalogFromAppwrite(limit = 50): Promise<UnifiedContent[]> {
  if (!isAppwriteConfigured()) return [];
  try {
    const { tablesDB } = createAdminClient();
    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.contentCatalog,
      queries: [Query.limit(limit), Query.orderDesc("$createdAt")],
    });
    return (res.rows || []).map((r) => mapCatalogRow(r as unknown as Record<string, unknown>));
  } catch {
    return [];
  }
}

async function getAnimeWithFallback(
  fn: () => Promise<UnifiedContent[]>,
  fallbackLimit = 16
): Promise<UnifiedContent[]> {
  const primary = await fn();
  if (primary.length > 0) return primary;
  return jikanProvider.getTrending(fallbackLimit);
}

export async function getHomepageData(): Promise<{
  featured: UnifiedContent[];
  rails: CategoryRail[];
}> {
  const [
    appwriteCatalog,
    tmdbTrending,
    tmdbPopularMovies,
    tmdbTopMovies,
    tmdbUpcoming,
    tmdbSeries,
    animeTrending,
    animePopular,
    animeTop,
    animeUpcoming,
    tvSchedule,
    iaMovies,
  ] = await Promise.all([
    getCatalogFromAppwrite(30),
    tmdbProvider.isConfigured() ? tmdbProvider.getTrending(18) : Promise.resolve([]),
    tmdbProvider.isConfigured() ? tmdbProvider.getPopularMovies(18) : Promise.resolve([]),
    tmdbProvider.isConfigured() ? tmdbProvider.getTopRatedMovies(10) : Promise.resolve([]),
    tmdbProvider.isConfigured() ? tmdbProvider.getUpcomingMovies(16) : Promise.resolve([]),
    tmdbProvider.isConfigured() ? tmdbProvider.getPopularSeries(18) : Promise.resolve([]),
    getAnimeWithFallback(() => anilistProvider.getTrending(18), 18),
    getAnimeWithFallback(() => anilistProvider.getPopular(18), 18),
    getAnimeWithFallback(() => anilistProvider.getTopRated(10), 10),
    anilistProvider.getUpcoming(16),
    tvmazeProvider.getTrending(18),
    internetArchiveProvider.getTrending(12),
  ]);

  const playableSamples = appwriteCatalog.filter((c) => c.isPlayable);
  const freeOpenStreams = deduplicateContent([...playableSamples, ...iaMovies]);

  const featuredPool = deduplicateContent([
    ...playableSamples.filter((c) => c.isFeatured),
    ...tmdbTrending.slice(0, 4),
    ...animeTrending.slice(0, 4),
    ...freeOpenStreams.slice(0, 3),
  ]);

  const trendingNow = deduplicateContent([
    ...tmdbTrending,
    ...animeTrending.slice(0, 8),
    ...tvSchedule.slice(0, 6),
    ...freeOpenStreams.slice(0, 4),
  ]).slice(0, 20);

  const popularMovies = deduplicateContent([
    ...tmdbPopularMovies,
    ...freeOpenStreams,
  ]).slice(0, 20);

  const latestSeries = deduplicateContent([
    ...tmdbSeries,
    ...tvSchedule,
  ]).slice(0, 20);

  const rails: CategoryRail[] = [
    {
      id: "playable-now",
      title: "Watch Free Now (Openly Licensed)",
      subtitle: "Verified public-domain & Creative Commons streams ready for instant playback",
      slug: "playable",
      items: freeOpenStreams.slice(0, 18),
    },
    {
      id: "trending-now",
      title: "Trending Now",
      slug: "trending",
      items: trendingNow,
    },
    {
      id: "popular-movies",
      title: "Popular Movies",
      slug: "movies",
      items: popularMovies,
    },
    {
      id: "popular-anime",
      title: "Popular Anime",
      slug: "anime",
      items: deduplicateContent([...animePopular, ...animeTrending]).slice(0, 20),
    },
    {
      id: "latest-series",
      title: "Latest Web Series & TV Shows",
      slug: "series",
      items: latestSeries,
    },
    {
      id: "top-10-movies",
      title: "Top 10 Movies",
      slug: "top-movies",
      items: (tmdbTopMovies.length > 0 ? tmdbTopMovies : freeOpenStreams).slice(0, 10),
    },
    {
      id: "top-10-anime",
      title: "Top 10 Anime",
      slug: "top-anime",
      items: animeTop.slice(0, 10),
    },
    {
      id: "upcoming",
      title: "Upcoming Releases",
      slug: "upcoming",
      items: deduplicateContent([...tmdbUpcoming, ...animeUpcoming]).slice(0, 18),
    },
  ].filter((rail) => rail.items.length > 0);

  return {
    featured: featuredPool.slice(0, 6),
    rails,
  };
}

export async function unifiedSearch(filters: SearchFilters): Promise<UnifiedContent[]> {
  const tasks: Promise<UnifiedContent[]>[] = [];
  const type = filters.contentType || "all";

  if (type === "all" || type === "movie" || type === "series" || type === "tv" || type === "documentary") {
    if (tmdbProvider.isConfigured()) {
      tasks.push(tmdbProvider.search(filters));
    }
    tasks.push(tvmazeProvider.search(filters));
    if (type === "all" || type === "movie" || type === "documentary") {
      tasks.push(internetArchiveProvider.search(filters));
    }
  }

  if (type === "all" || type === "anime") {
    tasks.push(
      anilistProvider.search(filters).then((res) =>
        res.length > 0 ? res : jikanProvider.search(filters)
      )
    );
  }

  const [appwriteItems, ...providerLists] = await Promise.all([
    getCatalogFromAppwrite(40),
    ...tasks,
  ]);

  const queryLower = filters.query?.trim().toLowerCase() || "";
  const matchedAppwrite = appwriteItems.filter((item) => {
    if (queryLower && !item.title.toLowerCase().includes(queryLower) && !item.description.toLowerCase().includes(queryLower)) {
      return false;
    }
    return true;
  });

  let merged = deduplicateContent([...matchedAppwrite, ...providerLists.flat()]);

  if (filters.contentType && filters.contentType !== "all") {
    merged = merged.filter((item) => item.contentType === filters.contentType);
  }
  if (filters.genre) {
    const gLower = filters.genre.toLowerCase();
    merged = merged.filter((item) =>
      item.genres.some((g) => g.toLowerCase().includes(gLower))
    );
  }
  if (filters.year) {
    merged = merged.filter((item) => item.releaseYear === filters.year);
  }
  if (filters.language) {
    const lLower = filters.language.toLowerCase();
    merged = merged.filter((item) => item.language.toLowerCase() === lLower);
  }
  if (filters.minRating) {
    merged = merged.filter((item) => item.rating >= filters.minRating!);
  }
  if (filters.playableOnly) {
    merged = merged.filter((item) => item.isPlayable);
  }
  if (filters.provider) {
    const pLower = filters.provider.toLowerCase();
    merged = merged.filter(
      (item) =>
        item.sourceProvider.toLowerCase() === pLower ||
        item.streamingProviders?.some((sp) => sp.name.toLowerCase().includes(pLower))
    );
  }

  return merged.slice(0, filters.limit || 40);
}

async function getAppwriteSourcesAndSubtitles(contentId: string): Promise<{
  sources: PlaybackSource[];
  subtitles: SubtitleTrack[];
}> {
  if (!isAppwriteConfigured()) return { sources: [], subtitles: [] };
  try {
    const { tablesDB } = createAdminClient();
    const [srcRes, subRes] = await Promise.all([
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.contentSources,
        queries: [Query.equal("contentId", contentId), Query.equal("isActive", true)],
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.subtitles,
        queries: [Query.equal("contentId", contentId)],
      }),
    ]);

    const sources: PlaybackSource[] = (srcRes.rows || []).map((r) => {
      const row = r as unknown as Record<string, unknown>;
      return {
        id: String(row.$id),
        provider: row.provider as PlaybackSource["provider"],
        streamUrl: String(row.streamUrl),
        quality: (row.quality as PlaybackSource["quality"]) || "1080p",
        language: String(row.language || "en"),
        isSigned: Boolean(row.isSigned),
        introStartSec: typeof row.introStartSec === "number" ? row.introStartSec : undefined,
        introEndSec: typeof row.introEndSec === "number" ? row.introEndSec : undefined,
        recapStartSec: typeof row.recapStartSec === "number" ? row.recapStartSec : undefined,
        recapEndSec: typeof row.recapEndSec === "number" ? row.recapEndSec : undefined,
      };
    });

    const subtitles: SubtitleTrack[] = (subRes.rows || []).map((r) => {
      const row = r as unknown as Record<string, unknown>;
      return {
        id: String(row.$id),
        language: String(row.language || "en"),
        label: String(row.label || "English"),
        url: String(row.fileUrl),
        format: (row.format as "vtt" | "srt") || "vtt",
      };
    });

    return { sources, subtitles };
  } catch {
    return { sources: [], subtitles: [] };
  }
}

export async function getContentDetails(
  id: string,
  country = "US"
): Promise<ContentDetails | null> {
  let details: ContentDetails | null = null;

  // 1. Check Appwrite catalog first (for seeded/admin-managed items)
  if (isAppwriteConfigured()) {
    try {
      const { tablesDB } = createAdminClient();
      const row = await tablesDB.getRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.contentCatalog,
        rowId: id,
      });
      const base = mapCatalogRow(row as unknown as Record<string, unknown>);
      details = {
        ...base,
        cast: [],
        playbackSources: [],
        subtitles: [],
        related: [],
      };
    } catch {
      // Not in Appwrite catalog directly; resolve from provider
    }
  }

  // 2. Resolve from provider if needed
  if (!details) {
    if (id.startsWith("tmdb-")) {
      details = await tmdbProvider.getDetails(id, country);
    } else if (id.startsWith("anilist-")) {
      details = await anilistProvider.getDetails(id);
    } else if (id.startsWith("jikan-")) {
      details = await jikanProvider.getDetails(id);
    } else if (id.startsWith("tvmaze-")) {
      details = await tvmazeProvider.getDetails(id);
    } else if (id.startsWith("ia-")) {
      details = await internetArchiveProvider.getDetails(id);
    }
  }

  if (!details) return null;

  // 3. Attach Appwrite playback sources & subtitles
  const { sources, subtitles } = await getAppwriteSourcesAndSubtitles(id);
  if (sources.length > 0) {
    details.playbackSources = [...sources, ...details.playbackSources];
    details.isPlayable = true;
  }
  if (subtitles.length > 0) {
    details.subtitles = [...subtitles, ...details.subtitles];
  }

  // 4. Enrich in parallel with OMDb, Watchmode, and YouTube trailer if missing
  const [omdbData, watchmodeOffers, ytTrailer] = await Promise.all([
    omdbProvider.isConfigured()
      ? omdbProvider.lookup({
          imdbId: details.externalIds.imdb,
          title: details.title,
          year: details.releaseYear,
        })
      : Promise.resolve(null),
    watchmodeProvider.isConfigured()
      ? watchmodeProvider.getTitleSources({
          tmdbId: details.externalIds.tmdb,
          imdbId: details.externalIds.imdb,
          contentType: details.contentType === "movie" ? "movie" : "tv",
          region: country,
        })
      : Promise.resolve([]),
    !details.trailerYoutubeId && youtubeProvider.isConfigured()
      ? youtubeProvider.searchTrailer(`${details.title} ${details.releaseYear || ""}`.trim())
      : Promise.resolve(null),
  ]);

  if (omdbData) {
    details.imdbRating = omdbData.imdbRating ?? details.imdbRating;
    details.awards = omdbData.awards ?? details.awards;
    details.ageRating = omdbData.rated ?? details.ageRating;
    details.runtime = omdbData.runtimeMinutes ?? details.runtime;
  }

  if (watchmodeOffers.length > 0) {
    details.streamingProviders = [
      ...(details.streamingProviders || []),
      ...watchmodeOffers,
    ];
  }

  if (ytTrailer && !details.trailerYoutubeId) {
    details.trailerYoutubeId = ytTrailer.videoId;
  }

  return details;
}
