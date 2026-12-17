import { NextResponse } from "next/server";
import { ID, Permission, Query, Role } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireUser } from "@/lib/auth/session";

const historySchema = z.object({
  contentId: z.string().min(1),
  contentType: z.string().min(1),
  title: z.string().min(1),
  posterUrl: z.string().url().optional(),
  seasonNumber: z.number().int().min(0).optional(),
  episodeNumber: z.number().int().min(0).optional(),
  completed: z.boolean().optional(),
});

export async function GET() {
  try {
    const user = await requireUser();
    const { tablesDB } = createAdminClient();
    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchHistory,
      queries: [Query.equal("userId", user.id), Query.orderDesc("watchedAt"), Query.limit(50)],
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
    const parsed = historySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid history entry" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const item = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.watchHistory,
      rowId: ID.unique(),
      data: {
        userId: user.id,
        profileId: user.activeProfileId,
        ...parsed.data,
        completed: Boolean(parsed.data.completed),
        watchedAt: new Date().toISOString(),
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
    const id = url.searchParams.get("id");

    const { tablesDB } = createAdminClient();
    if (id) {
      const row = await tablesDB.getRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.watchHistory,
        rowId: id,
      });
      if ((row as unknown as Record<string, unknown>).userId !== user.id) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      await tablesDB.deleteRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.watchHistory,
        rowId: id,
      });
    } else {
      const all = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.watchHistory,
        queries: [Query.equal("userId", user.id), Query.limit(100)],
      });
      for (const row of all.rows || []) {
        await tablesDB.deleteRow({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: APPWRITE_CONFIG.tables.watchHistory,
          rowId: row.$id,
        });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
