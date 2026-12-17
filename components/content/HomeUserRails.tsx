"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/providers/AuthProvider";
import { ContentRail } from "./ContentRail";
import type { UnifiedContent } from "@/lib/types/content";

export function HomeUserRails({ fallbackPool }: { fallbackPool: UnifiedContent[] }) {
  const { user } = useAuth();
  const [watchlist, setWatchlist] = useState<UnifiedContent[]>([]);
  const [continueWatching, setContinueWatching] = useState<UnifiedContent[]>([]);

  useEffect(() => {
    if (!user) {
      setWatchlist([]);
      setContinueWatching([]);
      return;
    }

    (async () => {
      try {
        const [wlRes, progRes] = await Promise.all([
          fetch("/api/user/watchlist"),
          fetch("/api/user/progress"),
        ]);

        if (wlRes.ok) {
          const wlData = await wlRes.json();
          const mapped: UnifiedContent[] = (wlData.items || []).map(
            (r: Record<string, unknown>) => ({
              id: String(r.contentId),
              sourceProvider: "watchlist",
              externalIds: {},
              contentType: (r.contentType as UnifiedContent["contentType"]) || "movie",
              title: String(r.title || "Untitled"),
              description: "",
              posterUrl: typeof r.posterUrl === "string" ? r.posterUrl : undefined,
              genres: [],
              language: "en",
              rating: 0,
              isPlayable: false,
              licensingStatus: "metadata_only",
            })
          );
          setWatchlist(mapped);
        }

        if (progRes.ok) {
          const progData = await progRes.json();
          const poolMap = new Map(fallbackPool.map((item) => [item.id, item]));
          const cw: UnifiedContent[] = [];
          for (const p of progData.items || []) {
            if (p.percentage >= 95) continue;
            const found = poolMap.get(String(p.contentId));
            if (found) cw.push(found);
          }
          setContinueWatching(cw);
        }
      } catch {
        // Ignore
      }
    })();
  }, [user, fallbackPool]);

  if (!user) return null;

  return (
    <>
      {continueWatching.length > 0 && (
        <ContentRail
          title="Continue Watching"
          subtitle="Pick up right where you left off"
          items={continueWatching}
        />
      )}
      {watchlist.length > 0 && (
        <ContentRail title="My Watchlist" items={watchlist} />
      )}
    </>
  );
}
