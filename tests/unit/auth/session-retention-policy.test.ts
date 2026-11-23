import { describe, expect, it } from "vitest";
import { CUSTOMER_SESSION_LIMIT, sessionIdsBeyondLimit } from "@/modules/auth/session-retention-policy";

describe("customer session retention", () => {
  const newestFirst = Array.from({ length: 8 }, (_, i) => ({ id: `session-${8 - i}` }));
  it("retains the five newest session records", () => {
    expect(CUSTOMER_SESSION_LIMIT).toBe(5);
    expect(sessionIdsBeyondLimit(newestFirst)).toEqual(["session-3", "session-2", "session-1"]);
  });
  it("keeps all records when there are five or fewer", () => {
    expect(sessionIdsBeyondLimit(newestFirst.slice(0, 5))).toEqual([]);
  });
  it("is idempotent after cleanup", () => {
    const deleted = new Set(sessionIdsBeyondLimit(newestFirst));
    const kept = newestFirst.filter(({ id }) => !deleted.has(id));
    expect(sessionIdsBeyondLimit(kept)).toEqual([]);
  });
});
