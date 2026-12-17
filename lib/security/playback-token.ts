import crypto from "crypto";

function getSecret(): string {
  return (
    process.env.PLAYBACK_SIGNING_SECRET ||
    process.env.CRON_SECRET ||
    "charmshow-dev-signing-secret"
  );
}

export interface PlaybackTokenPayload {
  contentId: string;
  userId: string;
  exp: number;
}

export function signPlaybackToken(
  contentId: string,
  userId: string,
  ttlSeconds = 3600
): string {
  const payload: PlaybackTokenPayload = {
    contentId,
    userId,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyPlaybackToken(token: string): PlaybackTokenPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as PlaybackTokenPayload;
    if (!payload.contentId || !payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
