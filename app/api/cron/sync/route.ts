import { NextResponse } from "next/server";
import { ID } from "node-appwrite";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { getHomepageData } from "@/lib/services/content";

export async function POST(request: Request) {
  const authHeader = request.headers.get("authorization");
  const expected = process.env.CRON_SECRET;

  if (!expected || authHeader !== `Bearer ${expected}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { tablesDB } = createAdminClient();
  const jobId = ID.unique();
  const startedAt = new Date().toISOString();

  await tablesDB.createRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: APPWRITE_CONFIG.tables.syncJobs,
    rowId: jobId,
    data: {
      jobType: "scheduled_sync",
      status: "running",
      itemsProcessed: 0,
      startedAt,
    },
  });

  try {
    const data = await getHomepageData();
    const total = data.rails.reduce((acc, r) => acc + r.items.length, 0);

    await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.syncJobs,
      rowId: jobId,
      data: {
        status: "completed",
        itemsProcessed: total,
        finishedAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ success: true, jobId, itemsProcessed: total });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Cron sync error";
    await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.syncJobs,
      rowId: jobId,
      data: {
        status: "failed",
        errorMessage: message.slice(0, 500),
        finishedAt: new Date().toISOString(),
      },
    });
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
