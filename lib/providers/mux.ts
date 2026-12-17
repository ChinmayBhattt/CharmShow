import crypto from "crypto";

export class MuxProvider {
  isConfigured(): boolean {
    return Boolean(process.env.MUX_TOKEN_ID && process.env.MUX_TOKEN_SECRET);
  }

  hasSigningKey(): boolean {
    return Boolean(process.env.MUX_SIGNING_KEY_ID && process.env.MUX_SIGNING_PRIVATE_KEY);
  }

  getPlaybackUrl(playbackId: string): string {
    if (!this.hasSigningKey()) {
      return `https://stream.mux.com/${playbackId}.m3u8`;
    }
    const token = this.createSignedPlaybackToken(playbackId, "v");
    return `https://stream.mux.com/${playbackId}.m3u8?token=${token}`;
  }

  createSignedPlaybackToken(
    playbackId: string,
    aud: "v" | "t" | "g" | "s" = "v",
    ttlSeconds = 3600
  ): string {
    const keyId = process.env.MUX_SIGNING_KEY_ID;
    const privateKeyB64 = process.env.MUX_SIGNING_PRIVATE_KEY;
    if (!keyId || !privateKeyB64) {
      throw new Error("Mux signing keys are not configured");
    }

    const privateKey = Buffer.from(privateKeyB64, "base64").toString("utf8");
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT", kid: keyId })).toString("base64url");
    const payload = Buffer.from(
      JSON.stringify({
        sub: playbackId,
        aud,
        exp: Math.floor(Date.now() / 1000) + ttlSeconds,
      })
    ).toString("base64url");

    const signer = crypto.createSign("RSA-SHA256");
    signer.update(`${header}.${payload}`);
    const signature = signer.sign(privateKey, "base64url");
    return `${header}.${payload}.${signature}`;
  }

  async createDirectUpload(corsOrigin: string): Promise<{ uploadUrl: string; uploadId: string } | null> {
    if (!this.isConfigured()) return null;
    const auth = Buffer.from(
      `${process.env.MUX_TOKEN_ID}:${process.env.MUX_TOKEN_SECRET}`
    ).toString("base64");

    const res = await fetch("https://api.mux.com/video/v1/uploads", {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cors_origin: corsOrigin,
        new_asset_settings: {
          playback_policy: [this.hasSigningKey() ? "signed" : "public"],
        },
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: { id: string; url: string } };
    if (!json.data) return null;
    return { uploadId: json.data.id, uploadUrl: json.data.url };
  }
}

export const muxProvider = new MuxProvider();
