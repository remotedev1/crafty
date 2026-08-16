const SENSITIVE_KEY =
  /password|passwd|secret|token|authorization|cookie|session|api[-_]?key|client[-_]?secret|card|cvv|otp|pin/i;
const MAX_DEPTH = 5;
const MAX_STRING = 2000;

const VALUE_PATTERNS: readonly [RegExp, string][] = [
  [/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, "$1 [REDACTED]"],
  [/([?&](?:token|secret|password|api_key|apikey|key|authorization)=)[^&#\s]+/gi, "$1[REDACTED]"],
  [
    /(\b(?:token|secret|password|api[-_]?key|client[-_]?secret|authorization)\b\s*[:=]\s*)[^,;\s}\]]+/gi,
    "$1[REDACTED]",
  ],
  [/\b\d{12,19}\b/g, "[REDACTED_NUMBER]"],
];

export function redactText(value: string, max = MAX_STRING): string {
  let output = value;
  for (const [pattern, replacement] of VALUE_PATTERNS)
    output = output.replace(pattern, replacement);
  output = output.replace(/https?:\/\/[^\s)]+/gi, (raw) => {
    try {
      const url = new URL(raw);
      url.username = "";
      url.password = "";
      url.search = "";
      url.hash = "";
      return url.toString();
    } catch {
      return raw;
    }
  });
  return output.length > max ? `${output.slice(0, max)}…` : output;
}

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > MAX_DEPTH) return "[MAX_DEPTH]";
  if (typeof value === "string") return redactText(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactText(value.message),
      stack: value.stack ? redactText(value.stack, 16000) : undefined,
    };
  }
  if (Array.isArray(value)) return value.slice(0, 50).map((item) => redactValue(item, depth + 1));
  if (typeof value === "object" && value) {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .slice(0, 100)
        .map(([key, item]) => [
          key,
          SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(item, depth + 1),
        ]),
    );
  }
  return redactText(String(value));
}
