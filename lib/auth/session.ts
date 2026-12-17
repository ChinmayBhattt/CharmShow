import { Query } from "node-appwrite";
import {
  APPWRITE_CONFIG,
  createAdminClient,
  createSessionClient,
} from "@/lib/appwrite/server";

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  emailVerification: boolean;
  role: "user" | "moderator" | "admin";
  country: string;
  activeProfileId?: string;
}

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  try {
    const { account } = await createSessionClient();
    const user = await account.get();

    let role: AuthenticatedUser["role"] = "user";
    let country = "US";
    let activeProfileId: string | undefined;

    try {
      const { tablesDB } = createAdminClient();
      const res = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.tables.usersProfiles,
        queries: [Query.equal("userId", user.$id), Query.limit(1)],
      });
      const profile = res.rows?.[0] as Record<string, unknown> | undefined;
      if (profile) {
        if (profile.role === "admin" || profile.role === "moderator") {
          role = profile.role;
        }
        if (typeof profile.country === "string") {
          country = profile.country;
        }
        if (typeof profile.activeProfileId === "string") {
          activeProfileId = profile.activeProfileId;
        }
      }
    } catch {
      // Profile lookup failed; default to user role
    }

    return {
      id: user.$id,
      email: user.email,
      name: user.name,
      emailVerification: Boolean(user.emailVerification),
      role,
      country,
      activeProfileId,
    };
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requireAdmin(): Promise<AuthenticatedUser> {
  const user = await requireUser();
  if (user.role !== "admin" && user.role !== "moderator") {
    throw new Error("FORBIDDEN");
  }
  return user;
}
