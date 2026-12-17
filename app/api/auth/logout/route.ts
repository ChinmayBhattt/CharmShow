import { NextResponse } from "next/server";
import { createSessionClient } from "@/lib/appwrite/server";
import { PROFILE_COOKIE_NAME, SESSION_COOKIE_NAME } from "@/lib/appwrite/config";

export async function POST() {
  try {
    const { account } = await createSessionClient();
    await account.deleteSession({ sessionId: "current" });
  } catch {
    // Ignore if already logged out
  }

  const response = NextResponse.json({ success: true });
  response.cookies.delete(SESSION_COOKIE_NAME);
  response.cookies.delete(PROFILE_COOKIE_NAME);
  return response;
}
