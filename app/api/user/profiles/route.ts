import crypto from "crypto";
import { NextResponse } from "next/server";
import { ID, Permission, Query, Role } from "node-appwrite";
import { z } from "zod";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { PROFILE_COOKIE_NAME } from "@/lib/appwrite/config";
import { requireUser } from "@/lib/auth/session";

const createProfileSchema = z.object({
  name: z.string().min(1).max(64),
  isKids: z.boolean().optional(),
  maxAgeRating: z.enum(["G", "PG", "PG-13", "R", "NC-17"]).optional(),
  pin: z.string().regex(/^\d{4,6}$/).optional(),
  preferredLanguage: z.string().min(2).max(8).optional(),
});

const selectProfileSchema = z.object({
  profileId: z.string().min(1),
  pin: z.string().optional(),
});

function hashPin(pin: string): string {
  return crypto.createHash("sha256").update(pin).digest("hex");
}

export async function GET() {
  try {
    const user = await requireUser();
    const { tablesDB } = createAdminClient();
    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.viewingProfiles,
      queries: [Query.equal("userId", user.id), Query.limit(10)],
    });
    return NextResponse.json({
      profiles: (res.rows || []).map((p: Record<string, unknown>) => ({
        id: p.$id,
        name: p.name,
        avatarUrl: p.avatarUrl,
        isKids: Boolean(p.isKids),
        maxAgeRating: p.maxAgeRating || "R",
        hasPin: Boolean(p.pinHash),
        preferredLanguage: p.preferredLanguage || "en",
      })),
      activeProfileId: user.activeProfileId,
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = createProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile data" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const row = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.viewingProfiles,
      rowId: ID.unique(),
      data: {
        userId: user.id,
        name: parsed.data.name,
        isKids: Boolean(parsed.data.isKids),
        maxAgeRating: parsed.data.isKids ? "PG" : parsed.data.maxAgeRating || "R",
        pinHash: parsed.data.pin ? hashPin(parsed.data.pin) : undefined,
        preferredLanguage: parsed.data.preferredLanguage || "en",
        createdAt: new Date().toISOString(),
      },
      permissions: [
        Permission.read(Role.user(user.id)),
        Permission.update(Role.user(user.id)),
        Permission.delete(Role.user(user.id)),
      ],
    });

    return NextResponse.json({ profile: row }, { status: 201 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json();
    const parsed = selectProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile selection" }, { status: 400 });
    }

    const { tablesDB } = createAdminClient();
    const profile = (await tablesDB.getRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.viewingProfiles,
      rowId: parsed.data.profileId,
    })) as unknown as Record<string, unknown>;

    if (profile.userId !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (profile.pinHash) {
      if (!parsed.data.pin || hashPin(parsed.data.pin) !== profile.pinHash) {
        return NextResponse.json({ error: "Invalid profile PIN" }, { status: 403 });
      }
    }

    await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.usersProfiles,
      rowId: user.id,
      data: { activeProfileId: parsed.data.profileId },
    });

    const response = NextResponse.json({ success: true, activeProfileId: parsed.data.profileId });
    response.cookies.set(PROFILE_COOKIE_NAME, parsed.data.profileId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return response;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
