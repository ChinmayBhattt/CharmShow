import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/appwrite/server";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

const schema = z.object({ email: z.string().email() });

export async function POST(request: Request) {
  const rl = checkRateLimit(`auth:forgot:${getClientIp(request)}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email" }, { status: 400 });
    }

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
    const { account } = createAdminClient();
    await account.createRecovery({
      email: parsed.data.email,
      url: `${appUrl}/reset-password`,
    });

    return NextResponse.json({
      success: true,
      message: "If an account exists, a password recovery email has been sent.",
    });
  } catch {
    return NextResponse.json({
      success: true,
      message: "If an account exists, a password recovery email has been sent.",
    });
  }
}
