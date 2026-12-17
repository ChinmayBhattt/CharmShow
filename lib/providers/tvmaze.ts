import { resilientFetch } from "@/lib/utils/http";
import type { ContentProvider } from "./base";
import type {
  CastMember,
  ContentDetails,
  EpisodeItem,
  SearchFilters,
  SeasonItem,
  UnifiedContent,
} from "@/lib/types/content";

const TVMAZE_BASE = process.env.TVMAZE_API_URL || "https://api.tvmaze.com";

interface TvMazeShow {
  id: number;
  name: string;
  language?: string;
  genres?: string[];
  status?: string;
  runtime?: number;
  averageRuntime?: number;
  premiered?: string;
  rating?: { average?: number | null };
  network?: { name?: string } | null;
  webChannel?: { name?: string } | null;
  externals?: { imdb?: string };
  image?: { medium?: string; original?: string };
  summary?: string;
}

interface TvMazeEpisode {
  id: number;
  name: string;
  season: number;
  number: number;
  airdate?: string;
  runtime?: number;
  image?: { medium?: string; original?: string };
  summary?: string;
}

function stripHtml(html?: string): string {
  if (!html) return "No description available.";
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function mapTvMazeShow(show: TvMazeShow): UnifiedContent {
  return {
    id: `tvmaze-${show.id}`,
    sourceProvider: "tvmaze",
    externalIds: {
      tvmaze: String(show.id),
      imdb: show.externals?.imdb,
    },
    contentType: show.webChannel ? "series" : "tv",
    title: show.name,
    description: stripHtml(show.summary),
    posterUrl: show.image?.original || show.image?.medium,
    backdropUrl: show.image?.original,
    releaseDate: show.premiered,
    releaseYear: show.premiered ? Number(show.premiered.slice(0, 4)) || undefined : undefined,
    genres: show.genres?.length ? show.genres : ["TV Shows"],
    language: (show.language || "en").slice(0, 2).toLowerCase(),
    rating: show.rating?.average ? Number(show.rating.average.toFixed(1)) : 0,
    runtime: show.runtime || show.averageRuntime,
    ageRating: "TV-14",
    isPlayable: false,
    licensingStatus: "metadata_only",
  };
}

export class TvMazeProvider implements ContentProvider {
  readonly name = "tvmaze";

  isConfigured(): boolean {
    return true;
  }

  async getTrending(limit = 20): Promise<UnifiedContent[]> {
    try {
      const schedule = await resilientFetch<{ show: TvMazeShow }[]>(
        `${TVMAZE_BASE}/schedule?country=US`,
        { cacheTtlMs: 15 * 60 * 1000 }
      );
      const seen = new Set<number>();
      const results: UnifiedContent[] = [];
      for (const entry of schedule || []) {
        if (!entry.show || seen.has(entry.show.id)) continue;
        seen.add(entry.show.id);
        results.push(mapTvMazeShow(entry.show));
        if (results.length >= limit) break;
      }
      return results;
    } catch {
      return [];
    }
  }

  async search(filters: SearchFilters): Promise<UnifiedContent[]> {
    if (!filters.query?.trim()) {
      return this.getTrending(filters.limit || 20);
    }
    try {
      const res = await resilientFetch<{ show: TvMazeShow }[]>(
        `${TVMAZE_BASE}/search/shows?q=${encodeURIComponent(filters.query.trim())}`,
        { cacheTtlMs: 10 * 60 * 1000 }
      );
      return (res || [])
        .slice(0, filters.limit || 20)
        .map((r) => mapTvMazeShow(r.show));
    } catch {
      return [];
    }
  }

  async getDetails(id: string): Promise<ContentDetails | null> {
    const match = id.match(/^tvmaze-(\d+)$/);
    if (!match) return null;
    try {
      const show = await resilientFetch<
        TvMazeShow & {
          _embedded?: {
            episodes?: TvMazeEpisode[];
            cast?: { person: { id: number; name: string; image?: { medium?: string } }; character: { name: string } }[];
          };
        }
      >(`${TVMAZE_BASE}/shows/${match[1]}?embed[]=episodes&embed[]=cast`, {
        cacheTtlMs: 15 * 60 * 1000,
      });

      const base = mapTvMazeShow(show);
      const seasonMap = new Map<number, EpisodeItem[]>();

      for (const ep of show._embedded?.episodes || []) {
        const list = seasonMap.get(ep.season) || [];
        list.push({
          id: `tvmaze-ep-${ep.id}`,
          seasonNumber: ep.season,
          episodeNumber: ep.number,
          title: ep.name,
          description: stripHtml(ep.summary),
          thumbnailUrl: ep.image?.original || ep.image?.medium,
          releaseDate: ep.airdate,
          runtime: ep.runtime,
          isPlayable: false,
        });
        seasonMap.set(ep.season, list);
      }

      const seasons: SeasonItem[] = Array.from(seasonMap.entries())
        .sort(([a], [b]) => a - b)
        .map(([seasonNumber, episodes]) => ({
          seasonNumber,
          title: `Season ${seasonNumber}`,
          episodeCount: episodes.length,
          episodes,
        }));

      const cast: CastMember[] = (show._embedded?.cast || []).slice(0, 15).map((c) => ({
        id: String(c.person.id),
        name: c.person.name,
        character: c.character?.name,
        profileUrl: c.person.image?.medium,
      }));

      return {
        ...base,
        network: show.network?.name || show.webChannel?.name,
        status: show.status,
        cast,
        seasons,
        playbackSources: [],
        subtitles: [],
        related: [],
      };
    } catch {
      return null;
    }
  }
}

export const tvmazeProvider = new TvMazeProvider();
