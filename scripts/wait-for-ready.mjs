const target = process.env.READINESS_URL ?? "http://127.0.0.1:3000/api/health/ready";
const timeoutMs = Number(process.env.READINESS_WAIT_TIMEOUT_MS ?? "60000");
const intervalMs = Number(process.env.READINESS_WAIT_INTERVAL_MS ?? "1000");
const deadline = Date.now() + timeoutMs;

while (Date.now() < deadline) {
  try {
    const response = await fetch(target, { cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (response.ok) {
      console.log(`Ready: ${target}`);
      process.exit(0);
    }
  } catch {
    // Keep polling until the release timeout expires.
  }
  await new Promise((resolve) => setTimeout(resolve, intervalMs));
}

console.error(`Readiness timed out after ${timeoutMs}ms: ${target}`);
process.exit(1);
