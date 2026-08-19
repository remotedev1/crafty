type Bucket = { count: number; resetAt: number };
export type AnalyticsRateLimitStore = Map<string, Bucket>;

const globalForRateLimit = globalThis as typeof globalThis & {
  __craftyAnalyticsRateLimitBuckets?: AnalyticsRateLimitStore;
};

const buckets =
  globalForRateLimit.__craftyAnalyticsRateLimitBuckets ?? new Map<string, Bucket>();
globalForRateLimit.__craftyAnalyticsRateLimitBuckets = buckets;

export function consumeAnalyticsRateLimit(
  key: string,
  input: Readonly<{ limit: number; windowMs: number; store?: AnalyticsRateLimitStore }>,
): boolean {
  if (!Number.isSafeInteger(input.limit) || input.limit < 1) {
    throw new Error("Analytics rate limit must be a positive integer.");
  }
  if (!Number.isSafeInteger(input.windowMs) || input.windowMs < 1) {
    throw new Error("Analytics rate-limit window must be a positive integer.");
  }
  const now = Date.now();
  const store = input.store ?? buckets;
  if (store.size > 2000) {
    for (const [bucketKey, bucket] of store) {
      if (bucket.resetAt <= now) store.delete(bucketKey);
    }
  }
  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + input.windowMs });
    return true;
  }
  if (current.count >= input.limit) return false;
  current.count += 1;
  return true;
}
