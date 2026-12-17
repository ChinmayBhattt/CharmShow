import { NextResponse } from "next/server";
import { ID, Permission, Role } from "node-appwrite";
import { z } from "zod";
import {
  APPWRITE_CONFIG,
  createAdminClient,
} from "@/lib/appwrite/server";
import { SESSION_COOKIE_NAME } from "@/lib/appwrite/config";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  country: z.string().length(2).optional(),
});

export async function POST(request: Request) {
  const rl = checkRateLimit(`auth:register:${getClientIp(request)}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { name, email, password, country = "US" } = parsed.data;
    const { account, tablesDB } = createAdminClient();

    const user = await account.create({
      userId: ID.unique(),
      email,
      password,
      name,
    });

    const session = await account.createEmailPasswordSession({
      email,
      password,
    });

    const now = new Date().toISOString();
    const profilePerms = [
      Permission.read(Role.user(user.$id)),
      Permission.update(Role.user(user.$id)),
      Permission.delete(Role.user(user.$id)),
    ];

    const defaultViewingProfileId = ID.unique();

    await Promise.all([
      tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.usersProfiles,
        rowId: user.$id,
        data: {
          userId: user.$id,
          email,
          displayName: name,
          role: "user",
          country: country.toUpperCase(),
          preferredLanguages: ["en"],
          notificationsEnabled: true,
          activeProfileId: defaultViewingProfileId,
          createdAt: now,
        },
        permissions: profilePerms,
      }),
      tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.viewingProfiles,
        rowId: defaultViewingProfileId,
        data: {
          userId: user.$id,
          name,
          isKids: false,
          maxAgeRating: "R",
          preferredLanguage: "en",
          createdAt: now,
        },
        permissions: profilePerms,
      }),
      tablesDB.createRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.subscriptions,
        rowId: user.$id,
        data: {
          userId: user.$id,
          plan: "free",
          status: "active",
          gateway: "none",
          updatedAt: now,
        },
        permissions: [Permission.read(Role.user(user.$id))],
      }),
    ]);

    const response = NextResponse.json(
      { user: { id: user.$id, email: user.email, name: user.name } },
      { status: 201 }
    );

    response.cookies.set(SESSION_COOKIE_NAME, session.secret, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 14,
    });

    return response;
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
