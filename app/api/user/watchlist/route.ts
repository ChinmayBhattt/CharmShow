import { NextResponse } from "next/server";
import { ID, Permission, Query, Role } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireUser } from "@/lib/auth/session";

const addSchema = z.object({
  contentId: z.string().min(1),
  contentType: z.string().min(1),
  title: z.string().min(1),
  posterUrl: z.string().url().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const { tablesDB } = createAdminClient();
    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchlists,
      queries: [Query.equal("userId", user.id), Query.orderDesc("addedAt"), Query.limit(50)],
    });
    return NextResponse.json({ items: res.rows || [] });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = addSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid watchlist item" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const existing = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchlists,
      queries: [
        Query.equal("userId", user.id),
        Query.equal("contentId", parsed.data.contentId),
        Query.limit(1),
      ],
    });

    if (existing.rows && existing.rows.length > 0) {
      return NextResponse.json({ item: existing.rows[0], alreadyExists: true });
    }

    const item = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchlists,
      rowId: ID.unique(),
      data: {
        userId: user.id,
        profileId: user.activeProfileId,
        contentId: parsed.data.contentId,
        contentType: parsed.data.contentType,
        title: parsed.data.title,
        posterUrl: parsed.data.posterUrl,
        addedAt: new Date().toISOString(),
      },
      permissions: [
        Permission.read(Role.user(user.id)),
        Permission.update(Role.user(user.id)),
        Permission.delete(Role.user(user.id)),
      ],
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const contentId = url.searchParams.get("contentId");
    if (!contentId) {
      return NextResponse.json({ error: "contentId required" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const existing = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchlists,
      queries: [
        Query.equal("userId", user.id),
        Query.equal("contentId", contentId),
        Query.limit(5),
      ],
    });

    for (const row of existing.rows || []) {
      await tablesDB.deleteRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.watchlists,
        rowId: row.$id,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
