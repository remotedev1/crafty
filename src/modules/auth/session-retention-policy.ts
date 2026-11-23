export const CUSTOMER_SESSION_LIMIT = 5;

/** Records must already be ordered by newest createdAt, then id descending. */
export function sessionIdsBeyondLimit(
  newestFirst: readonly { id: string }[],
  limit: number = CUSTOMER_SESSION_LIMIT,
): string[] {
  return newestFirst.slice(Math.max(0, limit)).map(({ id }) => id);
}
