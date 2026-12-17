import { NextResponse } from "next/server";
import { Query } from "node-appwrite";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireAdmin } from "@/lib/auth/session";
import { tmdbProvider } from "@/lib/providers/tmdb";
import { omdbProvider } from "@/lib/providers/omdb";
import { watchmodeProvider } from "@/lib/providers/watchmode";
import { youtubeProvider } from "@/lib/providers/youtube";
import { muxProvider } from "@/lib/providers/mux";
import { cloudflareStreamProvider } from "@/lib/providers/cloudflare-stream";

export async function GET() {
  try {
    await requireAdmin();
    const { tablesDB, users } = createAdminClient();

    const [usersList, catalogRes, syncRes, reportsRes, logsRes] = await Promise.all([
      users.list({ queries: [Query.limit(1)] }).catch(() => ({ total: 0 })),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.contentCatalog,
        queries: [Query.limit(25), Query.orderDesc("$createdAt")],
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.syncJobs,
        queries: [Query.limit(10), Query.orderDesc("startedAt")],
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.contentReports,
        queries: [Query.limit(20), Query.orderDesc("createdAt")],
      }),
      tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.adminLogs,
        queries: [Query.limit(20), Query.orderDesc("createdAt")],
      }),
    ]);

    return NextResponse.json({
      analytics: {
        totalUsers: usersList.total || 0,
        totalCatalogItems: catalogRes.total || catalogRes.rows?.length || 0,
        openReports: (reportsRes.rows || []).filter(
          (r: Record<string, unknown>) => r.status === "open"
        ).length,
      },
      integrations: {
        tmdb: tmdbProvider.isConfigured(),
        anilist: true,
        jikan: true,
        tvmaze: true,
        internetArchive: true,
        omdb: omdbProvider.isConfigured(),
        watchmode: watchmodeProvider.isConfigured(),
        youtube: youtubeProvider.isConfigured(),
        mux: muxProvider.isConfigured(),
        cloudflareStream: cloudflareStreamProvider.isConfigured(),
      },
      catalog: catalogRes.rows || [],
      syncJobs: syncRes.rows || [],
      reports: reportsRes.rows || [],
      auditLogs: logsRes.rows || [],
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Forbidden";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}
