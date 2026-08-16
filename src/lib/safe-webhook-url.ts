import { lookup } from "node:dns/promises";
import { request as httpsRequest, type RequestOptions } from "node:https";
import { isIP } from "node:net";

export type WebhookAddress = Readonly<{ address: string; family: number }>;
export type WebhookResolver = (hostname: string) => Promise<readonly WebhookAddress[]>;

function parseIpv4(address: string): readonly [number, number, number, number] | null {
  const parts = address.split(".");
  if (parts.length !== 4) return null;
  const octets = parts.map(Number);
  return octets.every((part) => Number.isInteger(part) && part >= 0 && part <= 255)
    ? (octets as [number, number, number, number])
    : null;
}

function isBlockedIpv4([first, second, third]: readonly [number, number, number, number]) {
  return (
    first === 0 ||
    first === 10 ||
    first === 127 ||
    (first === 100 && second >= 64 && second <= 127) ||
    (first === 169 && second === 254) ||
    (first === 172 && second >= 16 && second <= 31) ||
    (first === 192 && second === 0 && third === 0) ||
    (first === 192 && second === 0 && third === 2) ||
    (first === 192 && second === 88 && third === 99) ||
    (first === 192 && second === 168) ||
    (first === 198 && (second === 18 || second === 19)) ||
    (first === 198 && second === 51 && third === 100) ||
    (first === 203 && second === 0 && third === 113) ||
    first >= 224
  );
}

function parseIpv6(address: string): bigint | null {
  let value = address;
  const ipv4Tail = value.match(/(\d+\.\d+\.\d+\.\d+)$/)?.[1];
  if (ipv4Tail) {
    const octets = parseIpv4(ipv4Tail);
    if (!octets) return null;
    value = `${value.slice(0, -ipv4Tail.length)}${((octets[0] << 8) | octets[1]).toString(16)}:${((octets[2] << 8) | octets[3]).toString(16)}`;
  }
  const halves = value.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if ((halves.length === 1 && missing !== 0) || (halves.length === 2 && missing < 1)) return null;
  const groups = [...left, ...Array.from({ length: missing }, () => "0"), ...right];
  if (groups.length !== 8 || groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group))) return null;
  return groups.reduce((result, group) => (result << 16n) | BigInt(`0x${group}`), 0n);
}

function isIpv6Cidr(value: bigint, base: bigint, prefix: number) {
  return value >> BigInt(128 - prefix) === base >> BigInt(128 - prefix);
}

export function isBlockedWebhookAddress(address: string): boolean {
  const normalized = (address.toLowerCase().split("%")[0] ?? "").replace(/^\[|\]$/g, "");
  const ipv4 = parseIpv4(normalized);
  if (ipv4) return isBlockedIpv4(ipv4);
  if (isIP(normalized) !== 6) return true;
  const numeric = parseIpv6(normalized);
  if (numeric === null) return true;
  if (numeric >> 32n === 0xffffn) {
    const mapped = Number(numeric & 0xffffffffn);
    return isBlockedIpv4([
      (mapped >>> 24) & 255,
      (mapped >>> 16) & 255,
      (mapped >>> 8) & 255,
      mapped & 255,
    ]);
  }
  return (
    !isIpv6Cidr(numeric, 0x20000000000000000000000000000000n, 3) ||
    isIpv6Cidr(numeric, 0x20010000000000000000000000000000n, 32) ||
    isIpv6Cidr(numeric, 0x20010db8000000000000000000000000n, 32) ||
    isIpv6Cidr(numeric, 0x20020000000000000000000000000000n, 16)
  );
}

const systemResolver: WebhookResolver = async (hostname) =>
  lookup(hostname, { all: true, verbatim: true });

function parseWebhookUrl(rawUrl: string): URL {
  const url = new URL(rawUrl);
  if (url.protocol !== "https:") throw new Error("Webhook URL must use HTTPS.");
  if (url.username || url.password) throw new Error("Webhook URL must not include credentials.");
  if (url.port && url.port !== "443") throw new Error("Webhook URL must use port 443.");
  const hostname = url.hostname.toLowerCase();
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal")
  )
    throw new Error("Webhook destination is not allowed.");
  return url;
}

export type SafeWebhookTarget = Readonly<{ url: URL; addresses: readonly WebhookAddress[] }>;

export async function resolveSafeWebhookTarget(
  rawUrl: string,
  resolver: WebhookResolver = systemResolver,
): Promise<SafeWebhookTarget> {
  const url = parseWebhookUrl(rawUrl);
  const hostname = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const family = isIP(hostname);
  const addresses = family ? [{ address: hostname, family }] : await resolver(hostname);
  if (!addresses.length || addresses.some(({ address }) => isBlockedWebhookAddress(address))) {
    throw new Error("Webhook destination resolves to a private or reserved address.");
  }
  return { url, addresses };
}

export async function assertSafeWebhookUrl(rawUrl: string): Promise<URL> {
  return (await resolveSafeWebhookTarget(rawUrl)).url;
}

export function pinnedWebhookRequestOptions(target: SafeWebhookTarget): RequestOptions {
  const selected = target.addresses.find(({ family }) => family === 4) ?? target.addresses[0];
  if (!selected) throw new Error("Webhook destination did not resolve.");
  const tlsHostname = target.url.hostname.replace(/^\[|\]$/g, "");
  return {
    protocol: "https:",
    hostname: selected.address,
    port: 443,
    path: `${target.url.pathname}${target.url.search}`,
    servername: isIP(tlsHostname) ? undefined : tlsHostname,
    headers: { host: target.url.host },
  };
}

export type WebhookResponse = Readonly<{ ok: boolean; status: number; body: string }>;

export async function postSafeWebhook(
  rawUrl: string,
  body: string,
  headers: Readonly<Record<string, string>>,
  options: Readonly<{ timeoutMs?: number; resolver?: WebhookResolver }> = {},
): Promise<WebhookResponse> {
  const target = await resolveSafeWebhookTarget(rawUrl, options.resolver ?? systemResolver);
  const pinned = pinnedWebhookRequestOptions(target);
  const timeoutMs = options.timeoutMs ?? 10_000;
  return new Promise((resolve, reject) => {
    const request = httpsRequest(
      {
        ...pinned,
        method: "POST",
        headers: {
          ...pinned.headers,
          ...headers,
          "content-length": Buffer.byteLength(body).toString(),
        },
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => {
          if (responseBody.length < 1000)
            responseBody += chunk.slice(0, 1000 - responseBody.length);
        });
        response.on("end", () => {
          const status = response.statusCode ?? 0;
          resolve({ ok: status >= 200 && status < 300, status, body: responseBody });
        });
      },
    );
    request.setTimeout(timeoutMs, () => request.destroy(new Error("Webhook request timed out.")));
    request.on("error", reject);
    request.end(body);
  });
}
