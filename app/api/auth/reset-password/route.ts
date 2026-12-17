import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/appwrite/server";

const schema = z.object({
  userId: z.string().min(1),
  secret: z.string().min(1),
  password: z.string().min(8).max(128),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reset payload" }, { status: 400 });
    }

    const { account } = createAdminClient();
    await account.updateRecovery({
      userId: parsed.data.userId,
      secret: parsed.data.secret,
      password: parsed.data.password,
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Password reset failed";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
