import { NextResponse } from "next/server";
import { ID, Permission, Query, Role } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireUser } from "@/lib/auth/session";

const ratingSchema = z.object({
  contentId: z.string().min(1),
  rating: z.number().int().min(1).max(10),
  review: z.string().max(1000).optional(),
});

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = ratingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid rating" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const existing = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.userRatings,
      queries: [
        Query.equal("userId", user.id),
        Query.equal("contentId", parsed.data.contentId),
        Query.limit(1),
      ],
    });

    const data = {
      userId: user.id,
      contentId: parsed.data.contentId,
      rating: parsed.data.rating,
      review: parsed.data.review,
      updatedAt: new Date().toISOString(),
    };

    if (existing.rows && existing.rows.length > 0) {
      const updated = await tablesDB.updateRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.userRatings,
        rowId: existing.rows[0].$id,
        data,
      });
      return NextResponse.json({ item: updated });
    }

    const created = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.userRatings,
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
