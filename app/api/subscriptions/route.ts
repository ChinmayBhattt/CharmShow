import { NextResponse } from "next/server";
import { Query } from "node-appwrite";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireUser } from "@/lib/auth/session";

export async function GET() {
  const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY);
  const razorpayEnabled = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );

  try {
    const user = await requireUser();
    const { tablesDB } = createAdminClient();
    const res = await tablesDB.listRows({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.subscriptions,
      queries: [Query.equal("userId", user.id), Query.limit(1)],
    });

    const subscription = res.rows?.[0] || {
      plan: "free",
      status: "active",
      gateway: "none",
    };

    return NextResponse.json({
      subscription,
      paymentsConfigured: stripeEnabled || razorpayEnabled,
      gateways: {
        stripe: stripeEnabled,
        razorpay: razorpayEnabled,
      },
      plans: [
        { id: "free", name: "Free", priceMonthly: 0, features: ["Openly licensed catalog", "720p/1080p playback", "Watchlist & History"] },
        { id: "premium_monthly", name: "Premium Monthly", priceMonthly: 9.99, features: ["Full licensed catalog", "4K HDR & Multi-Audio", "4 simultaneous profiles"] },
        { id: "premium_annual", name: "Premium Annual", priceMonthly: 7.99, features: ["All Premium features", "20% annual savings", "Early access releases"] },
      ],
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST() {
  const stripeEnabled = Boolean(process.env.STRIPE_SECRET_KEY);
  const razorpayEnabled = Boolean(
    process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET
  );

  if (!stripeEnabled && !razorpayEnabled) {
    return NextResponse.json(
      {
        error: "Payments are disabled until Stripe or Razorpay credentials are configured.",
        paymentsConfigured: false,
      },
      { status: 503 }
    );
  }

  return NextResponse.json(
    { message: "Payment gateway configured. Connect webhook handler to finalize checkout." },
    { status: 200 }
  );
}
