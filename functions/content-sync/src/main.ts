/**
 * Appwrite Scheduled Function: Content Synchronization
 * Triggers the Next.js /api/cron/sync endpoint or runs direct sync tasks on a cron schedule.
 */
export default async function main({
  log,
  error,
}: {
  log: (msg: string) => void;
  error: (msg: string) => void;
}) {
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;
  const cronSecret = process.env.CRON_SECRET;

  if (!appUrl || !cronSecret) {
    error("Missing NEXT_PUBLIC_APP_URL or CRON_SECRET");
    return { ok: false, reason: "Missing environment configuration" };
  }

  try {
    const res = await fetch(`${appUrl}/api/cron/sync`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cronSecret}`,
        "Content-Type": "application/json",
      },
    });
    const data = await res.json();
    log(`Sync completed: ${JSON.stringify(data)}`);
    return { ok: res.ok, data };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    error(`Sync failed: ${message}`);
    return { ok: false, error: message };
  }
}
