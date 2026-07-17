type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

export function consumeEnquiryRateLimit(
  key: string,
  input: Readonly<{ limit: number; windowMs: number }>,
): boolean {
  const now = Date.now();
  if (buckets.size > 1000) clearExpiredEnquiryRateLimits(now);
  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + input.windowMs });
    return true;
  }
  if (current.count >= input.limit) return false;
  current.count += 1;
  return true;
}

export function clearExpiredEnquiryRateLimits(now = Date.now()): void {
  for (const [key, bucket] of buckets) {
    if (bucket.resetAt <= now) buckets.delete(key);
  }
}
