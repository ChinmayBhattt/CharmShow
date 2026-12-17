import { resilientFetch } from "@/lib/utils/http";

const YOUTUBE_BASE = "https://www.googleapis.com/youtube/v3";

export interface YouTubeTrailerResult {
  videoId: string;
  title: string;
  thumbnailUrl?: string;
  channelTitle?: string;
  embeddable: boolean;
}

export class YouTubeProvider {
  isConfigured(): boolean {
    return Boolean(process.env.YOUTUBE_API_KEY);
  }

  getEmbedUrl(videoId: string): string {
    return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1`;
  }

  async searchTrailer(query: string): Promise<YouTubeTrailerResult | null> {
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) return null;

    try {
      const searchRes = await resilientFetch<{
        items?: {
          id?: { videoId?: string };
          snippet?: {
            title?: string;
            channelTitle?: string;
            thumbnails?: { high?: { url?: string } };
          };
        }[];
      }>(
        `${YOUTUBE_BASE}/search?part=snippet&type=video&videoEmbeddable=true&maxResults=1&q=${encodeURIComponent(
          `${query} official trailer`
        )}&key=${encodeURIComponent(key)}`,
        { cacheTtlMs: 24 * 60 * 60 * 1000 }
      );

      const item = searchRes.items?.[0];
      const videoId = item?.id?.videoId;
      if (!videoId) return null;

      return {
        videoId,
        title: item.snippet?.title || "Official Trailer",
        thumbnailUrl: item.snippet?.thumbnails?.high?.url,
        channelTitle: item.snippet?.channelTitle,
        embeddable: true,
      };
    } catch {
      return null;
    }
  }
}

export const youtubeProvider = new YouTubeProvider();
