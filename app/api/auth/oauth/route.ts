import { NextResponse } from "next/server";
import { OAuthProvider } from "node-appwrite";
import { createAdminClient } from "@/lib/appwrite/server";
import { SESSION_COOKIE_NAME } from "@/lib/appwrite/config";

/**
 * GET /api/auth/oauth?action=google -> redirects to Appwrite Google OAuth2
 * GET /api/auth/oauth?userId=...&secret=... -> exchanges OAuth token for HTTP-only session cookie
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const userId = url.searchParams.get("userId");
  const secret = url.searchParams.get("secret");
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;

  const { account } = createAdminClient();

  if (action === "google") {
    const redirectUrl = await account.createOAuth2Token({
      provider: OAuthProvider.Google,
      success: `${appUrl}/api/auth/oauth`,
      failure: `${appUrl}/login?error=oauth_failed`,
    });
    return NextResponse.redirect(redirectUrl);
  }

  if (userId && secret) {
    try {
      const session = await account.createSession({ tokenId: userId, secret });
      const response = NextResponse.redirect(`${appUrl}/`);
      response.cookies.set(SESSION_COOKIE_NAME, session.secret, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 60 * 60 * 24 * 14,
      });
      return response;
    } catch {
      return NextResponse.redirect(`${appUrl}/login?error=oauth_session_failed`);
    }
  }

  return NextResponse.json({ error: "Invalid OAuth request" }, { status: 400 });
}
