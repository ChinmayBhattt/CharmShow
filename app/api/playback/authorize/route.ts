import { NextResponse } from "next/server";
import { Query } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { getCurrentUser } from "@/lib/auth/session";
import { getContentDetails } from "@/lib/services/content";
import { signPlaybackToken } from "@/lib/security/playback-token";
import { muxProvider } from "@/lib/providers/mux";

const schema = z.object({
  contentId: z.string().min(1),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid contentId" }, { status: 400 });
    }

    const { contentId } = parsed.data;
    const details = await getContentDetails(contentId);
    if (!details) {
      return NextResponse.json({ error: "Content not found" }, { status: 404 });
    }

    // If not playable (metadata-only), return official streaming provider links
    if (!details.isPlayable || details.playbackSources.length === 0) {
      return NextResponse.json({
        authorized: false,
        reason: "metadata_only",
        message: "Authorized direct playback is not available. Watch on official streaming providers.",
        streamingProviders: details.streamingProviders || [],
      });
    }

    // Enforce licensing status
    if (details.licensingStatus === "restricted" || details.licensingStatus === "metadata_only") {
      return NextResponse.json({
        authorized: false,
        reason: "licensing_restricted",
        streamingProviders: details.streamingProviders || [],
      }, { status: 403 });
    }

    const user = await getCurrentUser();

    // Enforce subscription entitlement for premium content
    if (details.isPremium) {
      if (!user) {
        return NextResponse.json(
          { authorized: false, reason: "authentication_required" },
          { status: 401 }
        );
      }

      const { tablesDB } = createAdminClient();
      const subRes = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.subscriptions,
        queries: [Query.equal("userId", user.id), Query.limit(1)],
      });
      const sub = subRes.rows?.[0] as Record<string, unknown> | undefined;
      const isPremiumActive =
        sub &&
        (sub.plan === "premium_monthly" || sub.plan === "premium_annual") &&
        (sub.status === "active" || sub.status === "trialing");

      if (!isPremiumActive) {
        return NextResponse.json(
          { authorized: false, reason: "premium_subscription_required" },
          { status: 403 }
        );
      }
    }

    const token = signPlaybackToken(contentId, user?.id || "guest", 3600);
    const sources = details.playbackSources.map((src) => {
      if (src.provider === "mux" && muxProvider.hasSigningKey() && src.streamUrl.includes("stream.mux.com/")) {
        const playbackId = src.streamUrl.split("stream.mux.com/")[1]?.split(".m3u8")[0];
        if (playbackId) {
          return { ...src, streamUrl: muxProvider.getPlaybackUrl(playbackId), isSigned: true };
        }
      }
      return src;
    });

    return NextResponse.json({
      authorized: true,
      playbackToken: token,
      sources,
      subtitles: details.subtitles,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Playback authorization failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
