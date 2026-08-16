import { describe, expect, it } from "vitest";

import { buildSessionViewModel, maskSessionIp } from "@/modules/auth/account-sessions";

const now = new Date("2026-08-09T12:00:00.000Z");

describe("account sessions model", () => {
  it("masks IPv4 and IPv6 addresses", () => {
    expect(maskSessionIp("192.168.1.44")).toBe("192.168.1.×");
    expect(maskSessionIp("2001:db8:85a3::8a2e:370:7334")).toBe("2001:db8:85a3:…");
    expect(maskSessionIp(null)).toBe("Unavailable");
  });

  it("identifies the current session and sorts it first", () => {
    const sessions = buildSessionViewModel(
      [
        {
          id: "other",
          createdAt: now,
          updatedAt: new Date(now.getTime() + 1000),
          expiresAt: new Date(now.getTime() + 86_400_000),
          ipAddress: "10.0.0.9",
          userAgent: "Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1",
        },
        {
          id: "current",
          createdAt: now,
          updatedAt: now,
          expiresAt: new Date(now.getTime() + 86_400_000),
          ipAddress: "192.168.1.44",
          userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/151.0.0.0 Safari/537.36",
        },
      ],
      "current",
    );

    expect(sessions[0]).toMatchObject({
      id: "current",
      isCurrent: true,
      device: "Windows device",
      browser: "Chrome",
      ipAddress: "192.168.1.×",
    });
    expect(sessions[1]).toMatchObject({
      id: "other",
      isCurrent: false,
      device: "iPhone",
      browser: "Safari",
    });
  });

  it("does not include raw session tokens in its view model contract", () => {
    const [session] = buildSessionViewModel(
      [
        {
          id: "current",
          createdAt: now,
          updatedAt: now,
          expiresAt: new Date(now.getTime() + 86_400_000),
          ipAddress: null,
          userAgent: null,
        },
      ],
      "current",
    );

    expect(session).not.toHaveProperty("token");
  });
});
