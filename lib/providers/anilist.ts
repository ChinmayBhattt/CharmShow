import { resilientFetch } from "@/lib/utils/http";
import type { ContentProvider } from "./base";
import type {
  CastMember,
  ContentDetails,
  EpisodeItem,
  SearchFilters,
  UnifiedContent,
} from "@/lib/types/content";

const ANILIST_ENDPOINT = process.env.ANILIST_API_URL || "https://graphql.anilist.co";

interface AniListMedia {
  id: number;
  idMal?: number;
  title: { romaji?: string; english?: string; native?: string };
  description?: string;
  format?: string;
  status?: string;
  episodes?: number;
  duration?: number;
  season?: string;
  seasonYear?: number;
  averageScore?: number;
  genres?: string[];
  isAdult?: boolean;
  coverImage?: { extraLarge?: string; large?: string };
  bannerImage?: string;
  trailer?: { id?: string; site?: string };
  nextAiringEpisode?: { airingAt: number; episode: number };
  studios?: { nodes?: { name: string }[] };
  characters?: {
    edges?: {
      role?: string;
      node?: { id: number; name?: { full?: string }; image?: { medium?: string } };
    }[];
  };
  recommendations?: {
    nodes?: { mediaRecommendation?: AniListMedia }[];
  };
}

function stripHtml(html?: string): string {
  if (!html) return "No description available.";
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
}

function mapAniListMedia(media: AniListMedia): UnifiedContent {
  const title = media.title.english || media.title.romaji || media.title.native || "Untitled Anime";
  return {
    id: `anilist-${media.id}`,
    sourceProvider: "anilist",
    externalIds: {
      anilist: String(media.id),
      mal: media.idMal ? String(media.idMal) : undefined,
    },
    contentType: "anime",
    title,
    originalTitle: media.title.native || media.title.romaji,
    description: stripHtml(media.description),
    posterUrl: media.coverImage?.extraLarge || media.coverImage?.large,
    backdropUrl: media.bannerImage || media.coverImage?.extraLarge,
    releaseDate: media.seasonYear ? `${media.seasonYear}-01-01` : undefined,
    releaseYear: media.seasonYear,
    genres: ["Anime", "Japanese Anime", ...(media.genres || [])],
    language: "ja",
    rating: media.averageScore ? Number((media.averageScore / 10).toFixed(1)) : 0,
    runtime: media.duration,
    ageRating: media.isAdult ? "R" : "PG-13",
    isPlayable: false,
    licensingStatus: "metadata_only",
    trailerYoutubeId: media.trailer?.site === "youtube" ? media.trailer.id : undefined,
  };
}

async function queryAniList<T>(query: string, variables: Record<string, unknown>, cacheKey: string): Promise<T | null> {
  try {
    const res = await resilientFetch<{ data?: T }>(ANILIST_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query, variables }),
      cacheKey,
      cacheTtlMs: 10 * 60 * 1000,
    });
    return res.data || null;
  } catch {
    return null;
  }
}

const LIST_QUERY = `
query ($page: Int, $perPage: Int, $sort: [MediaSort], $search: String, $genre: String, $seasonYear: Int, $format: MediaFormat, $status: MediaStatus) {
  Page(page: $page, perPage: $perPage) {
    media(type: ANIME, sort: $sort, search: $search, genre: $genre, seasonYear: $seasonYear, format: $format, status: $status, isAdult: false) {
      id
      idMal
      title { romaji english native }
      description(asHtml: false)
      format
      status
      episodes
      duration
      seasonYear
      averageScore
      genres
      isAdult
      coverImage { extraLarge large }
      bannerImage
      trailer { id site }
    }
  }
}`;

export class AniListProvider implements ContentProvider {
  readonly name = "anilist";

  isConfigured(): boolean {
    return true; // Public GraphQL API, no key required
  }

  async getBySort(
    sort: string[],
    limit = 20,
    extra: Record<string, unknown> = {}
  ): Promise<UnifiedContent[]> {
    const data = await queryAniList<{ Page: { media: AniListMedia[] } }>(
      LIST_QUERY,
      { page: 1, perPage: limit, sort, ...extra },
      `anilist:${sort.join(",")}:${limit}:${JSON.stringify(extra)}`
    );
    return (data?.Page?.media || []).map(mapAniListMedia);
  }

  async getTrending(limit = 20): Promise<UnifiedContent[]> {
    return this.getBySort(["TRENDING_DESC"], limit);
  }

  async getPopular(limit = 20): Promise<UnifiedContent[]> {
    return this.getBySort(["POPULARITY_DESC"], limit);
  }

  async getTopRated(limit = 10): Promise<UnifiedContent[]> {
    return this.getBySort(["SCORE_DESC"], limit);
  }

  async getUpcoming(limit = 20): Promise<UnifiedContent[]> {
    return this.getBySort(["POPULARITY_DESC"], limit, { status: "NOT_YET_RELEASED" });
  }

  async search(filters: SearchFilters): Promise<UnifiedContent[]> {
    const variables: Record<string, unknown> = {
      page: filters.page || 1,
      perPage: filters.limit || 20,
      sort: filters.query ? ["SEARCH_MATCH"] : ["POPULARITY_DESC"],
    };
    if (filters.query) variables.search = filters.query;
    if (filters.genre && filters.genre !== "Anime" && filters.genre !== "Japanese Anime") {
      variables.genre = filters.genre;
    }
    if (filters.year) variables.seasonYear = filters.year;

    const data = await queryAniList<{ Page: { media: AniListMedia[] } }>(
      LIST_QUERY,
      variables,
      `anilist:search:${JSON.stringify(variables)}`
    );
    return (data?.Page?.media || []).map(mapAniListMedia);
  }

  async getDetails(id: string): Promise<ContentDetails | null> {
    const match = id.match(/^anilist-(\d+)$/);
    if (!match) return null;
    const mediaId = Number(match[1]);

    const DETAIL_QUERY = `
    query ($id: Int) {
      Media(id: $id, type: ANIME) {
        id
        idMal
        title { romaji english native }
        description(asHtml: false)
        format
        status
        episodes
        duration
        season
        seasonYear
        averageScore
        genres
        isAdult
        coverImage { extraLarge large }
        bannerImage
        trailer { id site }
        nextAiringEpisode { airingAt episode }
        studios(isMain: true) { nodes { name } }
        characters(perPage: 12, sort: ROLE) {
          edges {
            role
            node { id name { full } image { medium } }
          }
        }
        recommendations(perPage: 10, sort: RATING_DESC) {
          nodes {
            mediaRecommendation {
              id
              idMal
              title { romaji english native }
              description(asHtml: false)
              seasonYear
              averageScore
              genres
              coverImage { extraLarge large }
              bannerImage
            }
          }
        }
      }
    }`;

    const data = await queryAniList<{ Media: AniListMedia }>(
      DETAIL_QUERY,
      { id: mediaId },
      `anilist:detail:${mediaId}`
    );
    const media = data?.Media;
    if (!media) return null;

    const base = mapAniListMedia(media);
    const cast: CastMember[] = (media.characters?.edges || [])
      .filter((e) => e.node?.name?.full)
      .map((e) => ({
        id: String(e.node!.id),
        name: e.node!.name!.full!,
        role: e.role,
        profileUrl: e.node!.image?.medium,
      }));

    const episodeTotal = media.episodes || 12;
    const episodes: EpisodeItem[] = Array.from({ length: Math.min(episodeTotal, 50) }, (_, i) => ({
      id: `anilist-${media.id}-ep-${i + 1}`,
      seasonNumber: 1,
      episodeNumber: i + 1,
      title: `Episode ${i + 1}`,
      runtime: media.duration,
      thumbnailUrl: media.bannerImage || media.coverImage?.large,
      isPlayable: false,
    }));

    return {
      ...base,
      studio: media.studios?.nodes?.[0]?.name,
      status: media.status,
      nextAiringAt: media.nextAiringEpisode
        ? new Date(media.nextAiringEpisode.airingAt * 1000).toISOString()
        : undefined,
      cast,
      seasons: [
        {
          seasonNumber: 1,
          title: media.season ? `${media.season} ${media.seasonYear || ""}`.trim() : "Season 1",
          episodeCount: episodeTotal,
          episodes,
        },
      ],
      playbackSources: [],
      subtitles: [],
      related: (media.recommendations?.nodes || [])
        .map((n) => n.mediaRecommendation)
        .filter((m): m is AniListMedia => Boolean(m))
        .map(mapAniListMedia),
    };
  }
}

export const anilistProvider = new AniListProvider();
