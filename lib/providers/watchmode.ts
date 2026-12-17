import { resilientFetch } from "@/lib/utils/http";
import type { StreamingProviderOffer } from "@/lib/types/content";

const WATCHMODE_BASE = "https://api.watchmode.com/v1";

interface WatchmodeSource {
  source_id: number;
  name: string;
  type: "sub" | "rent" | "buy" | "free" | "tve";
  region: string;
  web_url?: string;
}

export class WatchmodeProvider {
  isConfigured(): boolean {
    return Boolean(process.env.WATCHMODE_API_KEY);
  }

  async getTitleSources(params: {
    tmdbId?: string;
    imdbId?: string;
    contentType?: "movie" | "tv";
    region?: string;
  }): Promise<StreamingProviderOffer[]> {
    const key = process.env.WATCHMODE_API_KEY;
    if (!key) return [];

    const region = (params.region || "US").toUpperCase();
    try {
      let watchmodeId: number | null = null;
      if (params.imdbId) {
        const res = await resilientFetch<{ title_results?: { id: number }[] }>(
          `${WATCHMODE_BASE}/search/?apiKey=${encodeURIComponent(key)}&search_field=imdb_id&search_value=${encodeURIComponent(params.imdbId)}`,
          { cacheTtlMs: 60 * 60 * 1000 }
        );
        watchmodeId = res.title_results?.[0]?.id ?? null;
      } else if (params.tmdbId) {
        const field = params.contentType === "tv" ? "tmdb_tv_id" : "tmdb_movie_id";
        const res = await resilientFetch<{ title_results?: { id: number }[] }>(
          `${WATCHMODE_BASE}/search/?apiKey=${encodeURIComponent(key)}&search_field=${field}&search_value=${encodeURIComponent(params.tmdbId)}`,
          { cacheTtlMs: 60 * 60 * 1000 }
        );
        watchmodeId = res.title_results?.[0]?.id ?? null;
      }

      if (!watchmodeId) return [];

      const sources = await resilientFetch<WatchmodeSource[]>(
        `${WATCHMODE_BASE}/title/${watchmodeId}/sources/?apiKey=${encodeURIComponent(key)}&regions=${encodeURIComponent(region)}`,
        { cacheTtlMs: 30 * 60 * 1000 }
      );

      const seen = new Set<string>();
      const offers: StreamingProviderOffer[] = [];
      for (const s of sources || []) {
        const dedupeKey = `${s.source_id}-${s.type}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        offers.push({
          providerId: `wm-${s.source_id}`,
          name: s.name,
          type: s.type === "sub" ? "flatrate" : s.type === "tve" ? "ads" : s.type,
          url: s.web_url,
          region: s.region || region,
        });
      }
      return offers;
    } catch {
      return [];
    }
  }
}

export const watchmodeProvider = new WatchmodeProvider();
