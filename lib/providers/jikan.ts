import { resilientFetch } from "@/lib/utils/http";
import type { ContentProvider } from "./base";
import type { ContentDetails, SearchFilters, UnifiedContent } from "@/lib/types/content";

const JIKAN_BASE = process.env.JIKAN_API_URL || "https://api.jikan.moe/v4";

interface JikanAnime {
  mal_id: number;
  title: string;
  title_english?: string;
  title_japanese?: string;
  synopsis?: string;
  score?: number;
  episodes?: number;
  year?: number;
  aired?: { from?: string };
  rating?: string;
  images?: {
    jpg?: { large_image_url?: string; image_url?: string };
    webp?: { large_image_url?: string; image_url?: string };
  };
  trailer?: { youtube_id?: string };
  genres?: { name: string }[];
  studios?: { name: string }[];
  status?: string;
}

function mapJikanAnime(item: JikanAnime): UnifiedContent {
  const poster =
    item.images?.webp?.large_image_url ||
    item.images?.jpg?.large_image_url ||
    item.images?.jpg?.image_url;

  return {
    id: `jikan-${item.mal_id}`,
    sourceProvider: "jikan",
    externalIds: { mal: String(item.mal_id) },
    contentType: "anime",
    title: item.title_english || item.title,
    originalTitle: item.title_japanese || item.title,
    description: item.synopsis || "No synopsis available.",
    posterUrl: poster,
    backdropUrl: poster,
    releaseDate: item.aired?.from?.slice(0, 10),
    releaseYear: item.year,
    genres: ["Anime", "Japanese Anime", ...(item.genres?.map((g) => g.name) || [])],
    language: "ja",
    rating: item.score ? Number(item.score.toFixed(1)) : 0,
    ageRating: item.rating?.split(" ")[0] || "PG-13",
    isPlayable: false,
    licensingStatus: "metadata_only",
    trailerYoutubeId: item.trailer?.youtube_id || undefined,
  };
}

export class JikanProvider implements ContentProvider {
  readonly name = "jikan";

  isConfigured(): boolean {
    return true;
  }

  async getTrending(limit = 20): Promise<UnifiedContent[]> {
    try {
      const data = await resilientFetch<{ data: JikanAnime[] }>(
        `${JIKAN_BASE}/top/anime?filter=airing&limit=${Math.min(limit, 25)}`,
        { cacheTtlMs: 15 * 60 * 1000 }
      );
      return (data.data || []).map(mapJikanAnime);
    } catch {
      return [];
    }
  }

  async search(filters: SearchFilters): Promise<UnifiedContent[]> {
    try {
      const params = new URLSearchParams({
        limit: String(Math.min(filters.limit || 20, 25)),
        page: String(filters.page || 1),
        sfw: "true",
      });
      if (filters.query) params.set("q", filters.query);

      const data = await resilientFetch<{ data: JikanAnime[] }>(
        `${JIKAN_BASE}/anime?${params.toString()}`,
        { cacheTtlMs: 10 * 60 * 1000 }
      );
      return (data.data || []).map(mapJikanAnime);
    } catch {
      return [];
    }
  }

  async getDetails(id: string): Promise<ContentDetails | null> {
    const match = id.match(/^jikan-(\d+)$/);
    if (!match) return null;
    try {
      const res = await resilientFetch<{ data: JikanAnime }>(
        `${JIKAN_BASE}/anime/${match[1]}/full`,
        { cacheTtlMs: 15 * 60 * 1000 }
      );
      if (!res.data) return null;
      const base = mapJikanAnime(res.data);
      return {
        ...base,
        studio: res.data.studios?.[0]?.name,
        status: res.data.status,
        cast: [],
        playbackSources: [],
        subtitles: [],
        related: [],
      };
    } catch {
      return null;
    }
  }
}

export const jikanProvider = new JikanProvider();
