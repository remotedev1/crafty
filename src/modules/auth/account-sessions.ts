export type AccountSessionRecord = Readonly<{
  id: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
  ipAddress: string | null;
  userAgent: string | null;
}>;

export type AccountSessionView = Readonly<{
  id: string;
  isCurrent: boolean;
  device: string;
  browser: string;
  ipAddress: string;
  createdAt: Date;
  updatedAt: Date;
  expiresAt: Date;
}>;

function detectBrowser(userAgent: string) {
  if (/Edg\//i.test(userAgent)) return "Microsoft Edge";
  if (/OPR\//i.test(userAgent)) return "Opera";
  if (/Chrome\//i.test(userAgent)) return "Chrome";
  if (/Firefox\//i.test(userAgent)) return "Firefox";
  if (/Safari\//i.test(userAgent) && !/Chrome\//i.test(userAgent)) return "Safari";
  return "Unknown browser";
}

function detectDevice(userAgent: string) {
  if (/iPhone/i.test(userAgent)) return "iPhone";
  if (/iPad/i.test(userAgent)) return "iPad";
  if (/Android/i.test(userAgent)) return "Android device";
  if (/Windows/i.test(userAgent)) return "Windows device";
  if (/Macintosh|Mac OS X/i.test(userAgent)) return "Mac";
  if (/Linux/i.test(userAgent)) return "Linux device";
  return "Unknown device";
}

export function maskSessionIp(ipAddress: string | null): string {
  if (!ipAddress) return "Unavailable";

  if (ipAddress.includes(".")) {
    const parts = ipAddress.split(".");
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.×`;
  }

  if (ipAddress.includes(":")) {
    const parts = ipAddress.split(":").filter(Boolean);
    return `${parts.slice(0, 3).join(":")}${parts.length > 3 ? ":…" : ""}`;
  }

  return "Unavailable";
}

export function buildSessionViewModel(
  records: readonly AccountSessionRecord[],
  currentSessionId: string,
): AccountSessionView[] {
  return records
    .map((session) => {
      const userAgent = session.userAgent ?? "";
      return {
        id: session.id,
        isCurrent: session.id === currentSessionId,
        device: detectDevice(userAgent),
        browser: detectBrowser(userAgent),
        ipAddress: maskSessionIp(session.ipAddress),
        createdAt: session.createdAt,
        updatedAt: session.updatedAt,
        expiresAt: session.expiresAt,
      };
    })
    .sort(
      (a, b) =>
        Number(b.isCurrent) - Number(a.isCurrent) || b.updatedAt.getTime() - a.updatedAt.getTime(),
    );
}
