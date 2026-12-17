import { NextResponse } from "next/server";
import { ID } from "node-appwrite";
import { APPWRITE_CONFIG, createAdminClient } from "@/lib/appwrite/server";
import { requireAdmin } from "@/lib/auth/session";
import { getHomepageData } from "@/lib/services/content";

export async function POST() {
  try {
    const admin = await requireAdmin();
    const { tablesDB } = createAdminClient();
    const startedAt = new Date().toISOString();
    const jobId = ID.unique();

    await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.syncJobs,
      rowId: jobId,
      data: {
        jobType: "manual_catalog_sync",
        status: "running",
        itemsProcessed: 0,
        startedAt,
      },
    });

    const data = await getHomepageData();
    const totalItems = data.rails.reduce((acc, r) => acc + r.items.length, 0);

    await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.syncJobs,
      rowId: jobId,
      data: {
        status: "completed",
        itemsProcessed: totalItems,
        finishedAt: new Date().toISOString(),
      },
    });

    await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.tables.adminLogs,
      rowId: ID.unique(),
      data: {
        actorUserId: admin.id,
        action: "TRIGGER_SYNC",
        targetId: jobId,
        metadata: JSON.stringify({ itemsProcessed: totalItems }),
        createdAt: new Date().toISOString(),
      },
    });

    return NextResponse.json({ success: true, jobId, itemsProcessed: totalItems });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Sync failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 403 }
    );
  }
}
