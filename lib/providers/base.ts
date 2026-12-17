import type {
  ContentDetails,
  SearchFilters,
  UnifiedContent,
} from "@/lib/types/content";

/**
 * Modular provider interface so new entertainment APIs can be added
 * without modifying the core application.
 */
export interface ContentProvider {
  readonly name: string;
  isConfigured(): boolean;
  getTrending(limit?: number): Promise<UnifiedContent[]>;
  search(filters: SearchFilters): Promise<UnifiedContent[]>;
  getDetails?(id: string): Promise<ContentDetails | null>;
}
