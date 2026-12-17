import { NextResponse } from "next/server";
import { unifiedSearch } from "@/lib/services/content";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";
import type { ContentType } from "@/lib/types/content";

export async function GET(request: Request) {
  const rl = checkRateLimit(`search:${getClientIp(request)}`, 45, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const url = new URL(request.url);
  const query = url.searchParams.get("q") || undefined;
  const contentType = (url.searchParams.get("type") || "all") as ContentType | "all";
  const genre = url.searchParams.get("genre") || undefined;
  const yearParam = url.searchParams.get("year");
  const year = yearParam ? Number(yearParam) || undefined : undefined;
  const language = url.searchParams.get("language") || undefined;
  const minRatingParam = url.searchParams.get("minRating");
  const minRating = minRatingParam ? Number(minRatingParam) || undefined : undefined;
  const provider = url.searchParams.get("provider") || undefined;
  const playableOnly = url.searchParams.get("playableOnly") === "true";
  const page = Number(url.searchParams.get("page") || "1") || 1;
  const limit = Math.min(Number(url.searchParams.get("limit") || "30") || 30, 60);

  const results = await unifiedSearch({
    query,
    contentType,
    genre,
    year,
    language,
    minRating,
    provider,
    playableOnly,
    page,
    limit,
  });

  return NextResponse.json({
    results,
    total: results.length,
    page,
  });
}
