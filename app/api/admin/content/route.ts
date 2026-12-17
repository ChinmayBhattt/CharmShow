import { NextResponse } from "next/server";
import { ID } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireAdmin } from "@/lib/auth/session";

const createContentSchema = z.object({
  title: z.string().min(1).max(256),
  contentType: z.enum(["movie", "series", "anime", "tv", "documentary"]),
  description: z.string().min(1),
  posterUrl: z.string().url().optional(),
  backdropUrl: z.string().url().optional(),
  releaseDate: z.string().optional(),
  genres: z.array(z.string()).default(["Movies"]),
  language: z.string().default("en"),
  rating: z.number().min(0).max(10).default(7.5),
  runtime: z.number().int().min(0).default(90),
  ageRating: z.string().default("PG-13"),
  isFeatured: z.boolean().default(false),
  isPremium: z.boolean().default(false),
  licensingStatus: z.enum(["public_domain", "licensed", "metadata_only", "restricted"]).default("licensed"),
  licenseName: z.string().default("Authorized Distribution License"),
  streamUrl: z.string().url().optional(),
  provider: z.enum(["internet_archive", "mux", "cloudflare_stream", "hls", "dash", "mp4"]).default("hls"),
});

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin();
    const body = await request.json();
    const parsed = createContentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid content payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const internalId = `cs-${Date.now()}`;
    const now = new Date().toISOString();
    const { tablesDB } = createAdminClient();

    const row = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.contentCatalog,
      rowId: internalId,
      data: {
        internalId,
        contentType: d.contentType,
        title: d.title,
        description: d.description,
        posterUrl: d.posterUrl,
        backdropUrl: d.backdropUrl || d.posterUrl,
        releaseDate: d.releaseDate,
        genres: d.genres,
        language: d.language,
        rating: d.rating,
        runtime: d.runtime,
        ageRating: d.ageRating,
        isPlayable: Boolean(d.streamUrl),
        isFeatured: d.isFeatured,
        isPremium: d.isPremium,
        licensingStatus: d.licensingStatus,
        geoAvailability: ["GLOBAL"],
        lastSyncedAt: now,
      },
    });

    if (d.streamUrl) {
      await tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.contentSources,
        rowId: ID.unique(),
        data: {
          contentId: internalId,
          provider: d.provider,
          streamUrl: d.streamUrl,
          quality: "1080p",
          language: d.language,
          isSigned: false,
          isActive: true,
        },
      });
    }

    await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.contentLicenses,
      rowId: ID.unique(),
      data: {
        contentId: internalId,
        licenseName: d.licenseName,
        embeddingAllowed: true,
        redistributionAllowed: false,
        verifiedAt: now,
      },
    });

    await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.adminLogs,
      rowId: ID.unique(),
      data: {
        actorUserId: admin.id,
        action: "CREATE_CONTENT",
        targetId: internalId,
        metadata: JSON.stringify({ title: d.title, contentType: d.contentType }),
        createdAt: now,
      },
    });

    return NextResponse.json({ item: row }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400 }
    );
  }
}

export async function DELETE(request: Request) {
  try {
    const admin = await requireAdmin();
    const url = new URL(request.url);
    const id = url.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const { tablesDB } = createAdminClient();
    await tablesDB.deleteRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.contentCatalog,
      rowId: id,
    });

    await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.adminLogs,
      rowId: ID.unique(),
      data: {
        actorUserId: admin.id,
        action: "DELETE_CONTENT",
        targetId: id,
        createdAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}
