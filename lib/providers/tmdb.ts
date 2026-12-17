import { resilientFetch } from "@/lib/utils/http";
import type { ContentProvider } from "./base";
import type {
  CastMember,
  ContentDetails,
  ContentType,
  SearchFilters,
  SeasonItem,
  StreamingProviderOffer,
  UnifiedContent,
} from "@/lib/types/content";

const TMDB_BASE = "https://api.themoviedb.org/3";
const TMDB_IMG = "https://image.tmdb.org/t/p";

const MOVIE_GENRES: Record<number, string> = {
  28: "Action",
  12: "Adventure",
  16: "Animated Movies",
  35: "Comedy",
  80: "Crime",
  99: "Documentaries",
  18: "Drama",
  10751: "Family",
  14: "Fantasy",
  36: "History",
  27: "Horror",
  10402: "Music",
  9648: "Mystery",
  10749: "Romance",
  878: "Science Fiction",
  53: "Thriller",
  10752: "War",
  37: "Western",
};

interface TmdbResult {
  id: number;
  media_type?: "movie" | "tv" | "person";
  title?: string;
  name?: string;
  original_title?: string;
  original_name?: string;
  overview?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  release_date?: string;
  first_air_date?: string;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
  original_language?: string;
  vote_average?: number;
  runtime?: number;
  episode_run_time?: number[];
  adult?: boolean;
  tagline?: string;
  status?: string;
  seasons?: {
    season_number: number;
    name: string;
    overview?: string;
    poster_path?: string | null;
    air_date?: string;
    episode_count?: number;
  }[];
  credits?: {
    cast?: { id: number; name: string; character?: string; profile_path?: string | null }[];
    crew?: { id: number; name: string; job?: string }[];
  };
  videos?: {
    results?: { key: string; site: string; type: string; official?: boolean }[];
  };
  recommendations?: { results?: TmdbResult[] };
  "watch/providers"?: {
    results?: Record<
      string,
      {
        link?: string;
        flatrate?: { provider_id: number; provider_name: string; logo_path?: string }[];
        rent?: { provider_id: number; provider_name: string; logo_path?: string }[];
        buy?: { provider_id: number; provider_name: string; logo_path?: string }[];
      }
    >;
  };
  external_ids?: { imdb_id?: string };
}

function getHeaders(): HeadersInit {
  const token = process.env.TMDB_ACCESS_TOKEN;
  if (token) {
    return {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    };
  }
  return { Accept: "application/json" };
}

function withKey(path: string): string {
  const sep = path.includes("?") ? "&" : "?";
  const key = process.env.TMDB_API_KEY;
  if (!process.env.TMDB_ACCESS_TOKEN && key) {
    return `${TMDB_BASE}${path}${sep}api_key=${encodeURIComponent(key)}`;
  }
  return `${TMDB_BASE}${path}`;
}

function mapGenres(item: TmdbResult): string[] {
  if (item.genres && item.genres.length > 0) {
    return item.genres.map((g) => g.name);
  }
  return (item.genre_ids || [])
    .map((id) => MOVIE_GENRES[id])
    .filter((g): g is string => Boolean(g));
}

function inferContentType(item: TmdbResult, forced?: ContentType): ContentType {
  if (forced) return forced;
  const genres = mapGenres(item);
  if (genres.includes("Documentaries")) return "documentary";
  if (item.media_type === "tv" || (!item.title && item.name)) return "series";
  return "movie";
}

function mapTmdbItem(item: TmdbResult, forcedType?: ContentType): UnifiedContent {
  const mediaKind = forcedType === "series" || forcedType === "tv" || item.media_type === "tv" ? "tv" : "movie";
  const title = item.title || item.name || "Untitled";
  const releaseDate = item.release_date || item.first_air_date;
  const releaseYear = releaseDate ? Number(releaseDate.slice(0, 4)) || undefined : undefined;

  return {
    id: `tmdb-${mediaKind}-${item.id}`,
    sourceProvider: "tmdb",
    externalIds: {
      tmdb: String(item.id),
      imdb: item.external_ids?.imdb_id,
    },
    contentType: inferContentType(item, forcedType),
    title,
    originalTitle: item.original_title || item.original_name,
    description: item.overview || "No description available.",
    posterUrl: item.poster_path ? `${TMDB_IMG}/w500${item.poster_path}` : undefined,
    backdropUrl: item.backdrop_path ? `${TMDB_IMG}/w1280${item.backdrop_path}` : undefined,
    releaseDate,
    releaseYear,
    genres: mapGenres(item),
    language: item.original_language || "en",
    rating: Number(((item.vote_average || 0)).toFixed(1)),
    runtime: item.runtime || item.episode_run_time?.[0],
    ageRating: item.adult ? "R" : "PG-13",
    isPlayable: false,
    licensingStatus: "metadata_only",
  };
}

export class TmdbProvider implements ContentProvider {
  readonly name = "tmdb";

  isConfigured(): boolean {
    return Boolean(process.env.TMDB_API_KEY || process.env.TMDB_ACCESS_TOKEN);
  }

  private async fetchTmdb<T>(path: string, ttlMs = 10 * 60 * 1000): Promise<T | null> {
    if (!this.isConfigured()) return null;
    try {
      return await resilientFetch<T>(withKey(path), {
        headers: getHeaders(),
        cacheTtlMs: ttlMs,
      });
    } catch {
      return null;
    }
  }

  async getTrending(limit = 20): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>("/trending/all/week");
    return (data?.results || [])
      .filter((r) => r.media_type !== "person")
      .slice(0, limit)
      .map((r) => mapTmdbItem(r));
  }

  async getPopularMovies(limit = 20): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>("/movie/popular");
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r, "movie"));
  }

  async getTopRatedMovies(limit = 10): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>("/movie/top_rated");
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r, "movie"));
  }

  async getUpcomingMovies(limit = 20): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>("/movie/upcoming");
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r, "movie"));
  }

  async getPopularSeries(limit = 20): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>("/tv/popular");
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r, "series"));
  }

  async getRegionalMovies(regionLanguage: string, limit = 16): Promise<UnifiedContent[]> {
    const data = await this.fetchTmdb<{ results: TmdbResult[] }>(
      `/discover/movie?with_original_language=${encodeURIComponent(regionLanguage)}&sort_by=popularity.desc`
    );
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r, "movie"));
  }

  async search(filters: SearchFilters): Promise<UnifiedContent[]> {
    if (!this.isConfigured()) return [];
    const page = filters.page || 1;
    const limit = filters.limit || 20;

    if (filters.query && filters.query.trim()) {
      const endpoint =
        filters.contentType === "movie"
          ? "/search/movie"
          : filters.contentType === "series" || filters.contentType === "tv"
          ? "/search/tv"
          : "/search/multi";

      const params = new URLSearchParams({
        query: filters.query.trim(),
        page: String(page),
      });
      if (filters.year) {
        params.set("year", String(filters.year));
      }

      const data = await this.fetchTmdb<{ results: TmdbResult[] }>(`${endpoint}?${params.toString()}`);
      return (data?.results || [])
        .filter((r) => r.media_type !== "person")
        .slice(0, limit)
        .map((r) =>
          mapTmdbItem(
            r,
            filters.contentType === "series" || filters.contentType === "tv"
              ? "series"
              : filters.contentType === "movie"
              ? "movie"
              : undefined
          )
        );
    }

    const params = new URLSearchParams({
      sort_by: "popularity.desc",
      page: String(page),
    });
    if (filters.language) params.set("with_original_language", filters.language);
    if (filters.minRating) params.set("vote_average.gte", String(filters.minRating));
    if (filters.year) params.set("primary_release_year", String(filters.year));

    const path =
      filters.contentType === "series" || filters.contentType === "tv"
        ? `/discover/tv?${params.toString()}`
        : `/discover/movie?${params.toString()}`;

    const data = await this.fetchTmdb<{ results: TmdbResult[] }>(path);
    return (data?.results || []).slice(0, limit).map((r) => mapTmdbItem(r));
  }

  async getDetails(id: string, country = "US"): Promise<ContentDetails | null> {
    if (!this.isConfigured()) return null;
    const match = id.match(/^tmdb-(movie|tv)-(\d+)$/);
    if (!match) return null;

    const [, kind, tmdbId] = match;
    const item = await this.fetchTmdb<TmdbResult>(
      `/${kind}/${tmdbId}?append_to_response=credits,videos,recommendations,watch/providers,external_ids`,
      15 * 60 * 1000
    );
    if (!item) return null;

    const base = mapTmdbItem(item, kind === "tv" ? "series" : "movie");
    const trailer = item.videos?.results?.find(
      (v) => v.site === "YouTube" && (v.type === "Trailer" || v.type === "Teaser")
    );

    const cast: CastMember[] = (item.credits?.cast || []).slice(0, 15).map((c) => ({
      id: String(c.id),
      name: c.name,
      character: c.character,
      profileUrl: c.profile_path ? `${TMDB_IMG}/w185${c.profile_path}` : undefined,
    }));

    const director = item.credits?.crew?.find((c) => c.job === "Director")?.name;

    const wpCountry = item["watch/providers"]?.results?.[country] || item["watch/providers"]?.results?.["US"];
    const streamingProviders: StreamingProviderOffer[] = [];
    if (wpCountry) {
      for (const p of wpCountry.flatrate || []) {
        streamingProviders.push({
          providerId: `tmdb-${p.provider_id}`,
          name: p.provider_name,
          logoUrl: p.logo_path ? `${TMDB_IMG}/w92${p.logo_path}` : undefined,
          type: "flatrate",
          url: wpCountry.link,
          region: country,
        });
      }
      for (const p of wpCountry.rent || []) {
        streamingProviders.push({
          providerId: `tmdb-${p.provider_id}`,
          name: p.provider_name,
          logoUrl: p.logo_path ? `${TMDB_IMG}/w92${p.logo_path}` : undefined,
          type: "rent",
          url: wpCountry.link,
          region: country,
        });
      }
    }

    const seasons: SeasonItem[] | undefined =
      kind === "tv" && item.seasons
        ? item.seasons
            .filter((s) => s.season_number >= 0)
            .map((s) => ({
              seasonNumber: s.season_number,
              title: s.name,
              overview: s.overview,
              posterUrl: s.poster_path ? `${TMDB_IMG}/w342${s.poster_path}` : undefined,
              airDate: s.air_date,
              episodeCount: s.episode_count || 0,
            }))
        : undefined;

    return {
      ...base,
      tagline: item.tagline,
      director,
      status: item.status,
      trailerYoutubeId: trailer?.key,
      cast,
      seasons,
      streamingProviders,
      playbackSources: [],
      subtitles: [],
      related: (item.recommendations?.results || [])
        .slice(0, 12)
        .map((r) => mapTmdbItem(r, kind === "tv" ? "series" : "movie")),
    };
  }

  async getSeasonEpisodes(tmdbId: string, seasonNumber: number) {
    const data = await this.fetchTmdb<{
      episodes?: {
        id: number;
        episode_number: number;
        name: string;
        overview?: string;
        still_path?: string | null;
        air_date?: string;
        runtime?: number;
      }[];
    }>(`/tv/${tmdbId}/season/${seasonNumber}`);

    return (data?.episodes || []).map((ep) => ({
      id: `tmdb-ep-${ep.id}`,
      seasonNumber,
      episodeNumber: ep.episode_number,
      title: ep.name,
      description: ep.overview,
      thumbnailUrl: ep.still_path ? `${TMDB_IMG}/w500${ep.still_path}` : undefined,
      releaseDate: ep.air_date,
      runtime: ep.runtime,
      isPlayable: false,
    }));
  }
}

export const tmdbProvider = new TmdbProvider();
