import { resilientFetch } from "@/lib/utils/http";

export interface OmdbEnrichment {
  imdbId?: string;
  imdbRating?: number;
  awards?: string;
  rated?: string;
  runtimeMinutes?: number;
  metascore?: string;
}

interface OmdbResponse {
  Response: "True" | "False";
  imdbID?: string;
  imdbRating?: string;
  Awards?: string;
  Rated?: string;
  Runtime?: string;
  Metascore?: string;
}

export class OmdbProvider {
  isConfigured(): boolean {
    return Boolean(process.env.OMDB_API_KEY);
  }

  async lookup(params: { imdbId?: string; title?: string; year?: number }): Promise<OmdbEnrichment | null> {
    const key = process.env.OMDB_API_KEY;
    if (!key) return null;

    const search = new URLSearchParams({ apikey: key });
    if (params.imdbId) {
      search.set("i", params.imdbId);
    } else if (params.title) {
      search.set("t", params.title);
      if (params.year) search.set("y", String(params.year));
    } else {
      return null;
    }

    try {
      const data = await resilientFetch<OmdbResponse>(
        `https://www.omdbapi.com/?${search.toString()}`,
        { cacheTtlMs: 60 * 60 * 1000 }
      );
      if (data.Response !== "True") return null;

      const parsedRating = data.imdbRating ? parseFloat(data.imdbRating) : NaN;
      const parsedRuntime = data.Runtime ? parseInt(data.Runtime, 10) : NaN;

      return {
        imdbId: data.imdbID,
        imdbRating: Number.isFinite(parsedRating) ? parsedRating : undefined,
        awards: data.Awards && data.Awards !== "N/A" ? data.Awards : undefined,
        rated: data.Rated && data.Rated !== "N/A" ? data.Rated : undefined,
        runtimeMinutes: Number.isFinite(parsedRuntime) ? parsedRuntime : undefined,
        metascore: data.Metascore && data.Metascore !== "N/A" ? data.Metascore : undefined,
      };
    } catch {
      return null;
    }
  }
}

export const omdbProvider = new OmdbProvider();
