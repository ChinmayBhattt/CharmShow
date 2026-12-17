import { NextResponse } from "next/server";
import { ID, Permission, Query, Role } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireUser } from "@/lib/auth/session";

const progressSchema = z.object({
  contentId: z.string().min(1),
  seasonNumber: z.number().int().min(0).default(0),
  episodeNumber: z.number().int().min(0).default(0),
  positionSec: z.number().int().min(0),
  durationSec: z.number().int().min(0),
});

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const url = new URL(request.url);
    const contentId = url.searchParams.get("contentId");

    const { tablesDB } = createAdminClient();
    const queries = [Query.equal("userId", user.id), Query.orderDesc("updatedAt"), Query.limit(30)];
    if (contentId) {
      queries.unshift(Query.equal("contentId", contentId));
    }

    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.playbackProgress,
      queries,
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
    const parsed = progressSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid progress payload" }, { status: 400 });
    }

    const { contentId, seasonNumber, episodeNumber, positionSec, durationSec } = parsed.data;
    const percentage = durationSec > 0 ? Math.min(100, Number(((positionSec / durationSec) * 100).toFixed(1))) : 0;

    const { tablesDB } = createAdminClient();
    const existing = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.playbackProgress,
      queries: [
        Query.equal("userId", user.id),
        Query.equal("contentId", contentId),
        Query.equal("seasonNumber", seasonNumber),
        Query.equal("episodeNumber", episodeNumber),
        Query.limit(1),
      ],
    });

    const data = {
      userId: user.id,
      profileId: user.activeProfileId,
      contentId,
      seasonNumber,
      episodeNumber,
      positionSec,
      durationSec,
      percentage,
      updatedAt: new Date().toISOString(),
    };

    if (existing.rows && existing.rows.length > 0) {
      const updated = await tablesDB.updateRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.playbackProgress,
        rowId: existing.rows[0].$id,
        data,
      });
      return NextResponse.json({ item: updated });
    }

    const created = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.playbackProgress,
      rowId: ID.unique(),
      data,
      permissions: [
        Permission.read(Role.user(user.id)),
        Permission.update(Role.user(user.id)),
        Permission.delete(Role.user(user.id)),
      ],
    });

    return NextResponse.json({ item: created }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
