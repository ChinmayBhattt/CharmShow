export type ContentType = "movie" | "series" | "anime" | "tv" | "documentary";

export type LicensingStatus =
  | "public_domain"
  | "licensed"
  | "metadata_only"
  | "restricted";

export type PlaybackProviderType =
  | "internet_archive"
  | "mux"
  | "cloudflare_stream"
  | "hls"
  | "dash"
  | "mp4"
  | "youtube";

export interface ExternalIds {
  tmdb?: string;
  imdb?: string;
  anilist?: string;
  mal?: string;
  tvmaze?: string;
  watchmode?: string;
  internetArchive?: string;
  youtube?: string;
  muxAssetId?: string;
  cloudflareUid?: string;
}

export interface StreamingProviderOffer {
  providerId: string;
  name: string;
  logoUrl?: string;
  type: "flatrate" | "rent" | "buy" | "free" | "ads";
  url?: string;
  region: string;
}

export interface PlaybackSource {
  id: string;
  provider: PlaybackProviderType;
  streamUrl: string;
  quality: "360p" | "480p" | "720p" | "1080p" | "4K" | "auto";
  language: string;
  isSigned: boolean;
  introStartSec?: number;
  introEndSec?: number;
  recapStartSec?: number;
  recapEndSec?: number;
}

export interface SubtitleTrack {
  id: string;
  language: string;
  label: string;
  url: string;
  format: "vtt" | "srt";
}

export interface CastMember {
  id: string;
  name: string;
  character?: string;
  role?: string;
  profileUrl?: string;
}

export interface EpisodeItem {
  id: string;
  seasonNumber: number;
  episodeNumber: number;
  title: string;
  description?: string;
  thumbnailUrl?: string;
  releaseDate?: string;
  runtime?: number;
  isPlayable?: boolean;
}

export interface SeasonItem {
  seasonNumber: number;
  title: string;
  overview?: string;
  posterUrl?: string;
  airDate?: string;
  episodeCount: number;
  episodes?: EpisodeItem[];
}

export interface UnifiedContent {
  id: string; // e.g., "tmdb-movie-550", "anilist-21", "ia-night-of-the-living-dead"
  sourceProvider: string;
  externalIds: ExternalIds;
  contentType: ContentType;
  title: string;
  originalTitle?: string;
  description: string;
  posterUrl?: string;
  backdropUrl?: string;
  releaseDate?: string;
  releaseYear?: number;
  genres: string[];
  language: string;
  rating: number; // 0-10 normalized
  imdbRating?: number;
  runtime?: number; // minutes
  ageRating?: string;
  isPlayable: boolean;
  isFeatured?: boolean;
  isPremium?: boolean;
  licensingStatus: LicensingStatus;
  licenseName?: string;
  streamingProviders?: StreamingProviderOffer[];
  trailerYoutubeId?: string;
}

export interface ContentDetails extends UnifiedContent {
  tagline?: string;
  awards?: string;
  director?: string;
  studio?: string;
  network?: string;
  status?: string;
  cast: CastMember[];
  seasons?: SeasonItem[];
  nextAiringAt?: string;
  playbackSources: PlaybackSource[];
  subtitles: SubtitleTrack[];
  related: UnifiedContent[];
}

export interface SearchFilters {
  query?: string;
  contentType?: ContentType | "all";
  genre?: string;
  year?: number;
  language?: string;
  minRating?: number;
  provider?: string;
  playableOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface CategoryRail {
  id: string;
  title: string;
  subtitle?: string;
  slug: string;
  items: UnifiedContent[];
}
