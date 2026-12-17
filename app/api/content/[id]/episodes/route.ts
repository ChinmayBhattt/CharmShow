import { NextResponse } from "next/server";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { getContentDetails } from "@/lib/services/content";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const decodedId = decodeURIComponent(id);
  const url = new URL(request.url);
  const season = Number(url.searchParams.get("season") || "1");

  if (decodedId.startsWith("tmdb-tv-")) {
    const tmdbId = decodedId.replace("tmdb-tv-", "");
    const episodes = await tmdbProvider.getSeasonEpisodes(tmdbId, season);
    return NextResponse.json({ season, episodes });
  }

  const details = await getContentDetails(decodedId);
  const foundSeason = details?.seasons?.find((s) => s.seasonNumber === season);
  return NextResponse.json({
    season,
    episodes: foundSeason?.episodes || [],
  });
}
