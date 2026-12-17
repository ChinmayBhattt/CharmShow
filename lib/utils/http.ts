interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export interface FetchOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  cacheTtlMs?: number;
  cacheKey?: string;
}

/**
 * Resilient HTTP fetch with timeout, exponential backoff retries,
 * in-memory TTL caching, and in-flight request deduplication.
 */
export async function resilientFetch<T>(
  url: string,
  options: FetchOptions = {}
): Promise<T> {
  const {
    timeoutMs = 10000,
    retries = 2,
    cacheTtlMs = 5 * 60 * 1000,
    cacheKey,
    ...fetchInit
  } = options;

  const key = cacheKey || `${fetchInit.method || "GET"}:${url}:${String(fetchInit.body || "")}`;
  const now = Date.now();

  if (cacheTtlMs > 0) {
    const cached = memoryCache.get(key);
    if (cached && cached.expiresAt > now) {
      return cached.value as T;
    }
  }

  const existing = inFlightRequests.get(key);
  if (existing) {
    return existing as Promise<T>;
  }

  const task = (async (): Promise<T> => {
    let lastError: unknown;

    for (let attempt = 0; attempt <= retries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const res = await fetch(url, {
          ...fetchInit,
          signal: controller.signal,
        });
        clearTimeout(timer);

        if (res.status === 429 || res.status >= 500) {
          throw new Error(`HTTP ${res.status}: ${res.statusText}`);
        }

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`);
        }

        const data = (await res.json()) as T;
        if (cacheTtlMs > 0) {
          memoryCache.set(key, {
            value: data,
            expiresAt: Date.now() + cacheTtlMs,
          });
        }
        return data;
      } catch (err) {
        clearTimeout(timer);
        lastError = err;
        if (attempt < retries) {
          const backoffMs = 300 * Math.pow(2, attempt);
          await new Promise((r) => setTimeout(r, backoffMs));
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error("Network request failed");
  })();

  inFlightRequests.set(key, task);
  try {
    return await task;
  } finally {
    inFlightRequests.delete(key);
  }
}

export function clearMemoryCache(prefix?: string) {
  if (!prefix) {
    memoryCache.clear();
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(prefix)) {
      memoryCache.delete(key);
    }
  }
}
