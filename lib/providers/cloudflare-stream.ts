export class CloudflareStreamProvider {
  isConfigured(): boolean {
    return Boolean(
      process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_STREAM_API_TOKEN
    );
  }

  getPlaybackUrl(videoUid: string): string {
    return `https://videodelivery.net/${encodeURIComponent(videoUid)}/manifest/video.m3u8`;
  }

  async createDirectUpload(): Promise<{ uploadUrl: string; uid: string } | null> {
    if (!this.isConfigured()) return null;
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID!;
    const token = process.env.CLOUDFLARE_STREAM_API_TOKEN!;

    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/direct_upload`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          maxDurationSeconds: 14400,
          requireSignedURLs: false,
        }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: { uploadURL: string; uid: string };
    };
    if (!json.result) return null;
    return { uploadUrl: json.result.uploadURL, uid: json.result.uid };
  }
}

export const cloudflareStreamProvider = new CloudflareStreamProvider();
