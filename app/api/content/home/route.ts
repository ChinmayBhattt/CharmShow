import { NextResponse } from "next/server";
import { getHomepageData } from "@/lib/services/content";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function GET(request: Request) {
  const rl = checkRateLimit(`content:home:${getClientIp(request)}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  try {
    const data = await getHomepageData();
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to load homepage";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
