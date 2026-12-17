import type { UnifiedContent } from "@/lib/types/content";

export interface RecommendationSignals {
  watchHistory: { contentId: string; contentType: string; genres?: string[] }[];
  watchlistIds: string[];
  favoriteGenres: string[];
  preferredLanguages: string[];
  ratedItems: { contentId: string; rating: number }[];
}

/**
 * Rule-based personalized recommendation engine.
 * Scores candidate items based on genre affinity, language preference,
 * user ratings, and excludes already-watched items.
 * Designed so an AI embedding/reranking stage can be layered on top later.
 */
export function scoreRecommendations(
  candidates: UnifiedContent[],
  signals: RecommendationSignals,
  limit = 16
): (UnifiedContent & { recommendationReason: string })[] {
  const watchedSet = new Set(signals.watchHistory.map((h) => h.contentId));
  const watchlistSet = new Set(signals.watchlistIds);
  const genreWeights = new Map<string, number>();

  for (const g of signals.favoriteGenres) {
    genreWeights.set(g.toLowerCase(), (genreWeights.get(g.toLowerCase()) || 0) + 3);
  }
  for (const h of signals.watchHistory) {
    for (const g of h.genres || []) {
      genreWeights.set(g.toLowerCase(), (genreWeights.get(g.toLowerCase()) || 0) + 1.5);
    }
  }

  const langSet = new Set(signals.preferredLanguages.map((l) => l.toLowerCase()));
  const highRatedSet = new Set(
    signals.ratedItems.filter((r) => r.rating >= 7).map((r) => r.contentId)
  );

  const scored = candidates
    .filter((item) => !watchedSet.has(item.id) && !watchlistSet.has(item.id))
    .map((item) => {
      let score = item.rating * 0.5;
      let reason = "Popular on CharmShow";

      const matchedGenres: string[] = [];
      for (const g of item.genres) {
        const w = genreWeights.get(g.toLowerCase());
        if (w) {
          score += w;
          matchedGenres.push(g);
        }
      }

      if (matchedGenres.length > 0) {
        reason = `Because you like ${matchedGenres[0]}`;
      }

      if (langSet.has(item.language.toLowerCase())) {
        score += 2;
      }

      if (item.isPlayable) {
        score += 1.5;
      }

      if (highRatedSet.has(item.id)) {
        score += 2;
      }

      return {
        ...item,
        _score: score,
        recommendationReason: reason,
      };
    });

  scored.sort((a, b) => b._score - a._score);

  return scored.slice(0, limit).map(({ _score: _omit, ...rest }) => rest);
}
