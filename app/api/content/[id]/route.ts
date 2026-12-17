import { NextResponse } from "next/server";
import { getContentDetails } from "@/lib/services/content";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const url = new URL(request.url);
  const country = url.searchParams.get("country") || "US";

  const details = await getContentDetails(decodeURIComponent(id), country);
  if (!details) {
    return NextResponse.json({ error: "Content not found" }, { status: 404 });
  }
  return NextResponse.json(details);
}
