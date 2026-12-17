import { describe, it, expect } from "vitest";
import { deduplicateContent } from "@/lib/services/content";
import { scoreRecommendations } from "@/lib/services/recommendations";
import { isOpenLicense } from "@/lib/providers/internet-archive";
import { signPlaybackToken, verifyPlaybackToken } from "@/lib/security/playback-token";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { omdbProvider } from "@/lib/providers/omdb";
import type { UnifiedContent } from "@/lib/types/content";

const sampleMovie = (overrides: Partial<UnifiedContent>): UnifiedContent => ({
  id: "test-1",
  sourceProvider: "tmdb",
  externalIds: {},
  contentType: "movie",
  title: "Night of the Living Dead",
  description: "Classic horror",
  genres: ["Horror", "Thriller"],
  language: "en",
  rating: 7.8,
  releaseYear: 1968,
  isPlayable: false,
  licensingStatus: "metadata_only",
  ...overrides,
});

describe("Content Deduplication", () => {
  it("deduplicates identical titles and prefers playable sources", () => {
    const metadataOnly = sampleMovie({ id: "tmdb-1", isPlayable: false });
    const playable = sampleMovie({
      id: "ia-night",
      sourceProvider: "internet_archive",
      isPlayable: true,
      licensingStatus: "public_domain",
    });

    const result = deduplicateContent([metadataOnly, playable]);
    expect(result).toHaveLength(1);
    expect(result[0].id).toBe("ia-night");
    expect(result[0].isPlayable).toBe(true);
  });
});

describe("Recommendation Engine", () => {
  it("ranks matching genres and excludes already watched items", () => {
    const candidates: UnifiedContent[] = [
      sampleMovie({ id: "watched-1", title: "Already Watched" }),
      sampleMovie({ id: "rec-horror", title: "Horror Pick", genres: ["Horror"], rating: 7.0 }),
      sampleMovie({ id: "rec-comedy", title: "Comedy Pick", genres: ["Comedy"], rating: 8.5 }),
    ];

    const recs = scoreRecommendations(candidates, {
      watchHistory: [{ contentId: "watched-1", contentType: "movie", genres: ["Horror"] }],
      watchlistIds: [],
      favoriteGenres: ["Horror"],
      preferredLanguages: ["en"],
      ratedItems: [],
    });

    expect(recs.map((r) => r.id)).not.toContain("watched-1");
    expect(recs[0].id).toBe("rec-horror");
    expect(recs[0].recommendationReason).toContain("Horror");
  });
});

describe("Internet Archive License Validation", () => {
  it("accepts Creative Commons and Public Domain licenses", () => {
    expect(isOpenLicense("https://creativecommons.org/publicdomain/mark/1.0/")).toBe(true);
    expect(isOpenLicense("https://creativecommons.org/licenses/by/4.0/")).toBe(true);
    expect(isOpenLicense("https://example.com/all-rights-reserved")).toBe(false);
    expect(isOpenLicense(undefined, undefined)).toBe(false);
  });
});

describe("Playback Token Signing & Verification", () => {
  it("signs and verifies valid playback tokens and rejects tampered ones", () => {
    const token = signPlaybackToken("ia-night-of-the-living-dead", "user-123", 3600);
    const verified = verifyPlaybackToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.contentId).toBe("ia-night-of-the-living-dead");
    expect(verified?.userId).toBe("user-123");

    const tampered = `${token.slice(0, -4)}xxxx`;
    expect(verifyPlaybackToken(tampered)).toBeNull();
  });
});

describe("Rate Limiter", () => {
  it("enforces maxRequests within the time window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});

describe("Optional Provider Graceful Degradation", () => {
  it("handles missing TMDB and OMDb keys without throwing", async () => {
    const prevTmdb = process.env.TMDB_API_KEY;
    const prevToken = process.env.TMDB_ACCESS_TOKEN;
    const prevOmdb = process.env.OMDB_API_KEY;

    delete process.env.TMDB_API_KEY;
    delete process.env.TMDB_ACCESS_TOKEN;
    delete process.env.OMDB_API_KEY;

    expect(tmdbProvider.isConfigured()).toBe(false);
    expect(omdbProvider.isConfigured()).toBe(false);
    expect(await tmdbProvider.getTrending(5)).toEqual([]);
    expect(await omdbProvider.lookup({ title: "Inception" })).toBeNull();

    if (prevTmdb) process.env.TMDB_API_KEY = prevTmdb;
    if (prevToken) process.env.TMDB_ACCESS_TOKEN = prevToken;
    if (prevOmdb) process.env.OMDB_API_KEY = prevOmdb;
  });
});
