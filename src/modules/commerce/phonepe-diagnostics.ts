export type PhonePeDiagnostic = Readonly<{
  ok: boolean;
  checks: readonly string[];
  problems: readonly string[];
}>;

export function diagnosePhonePeConfiguration(): PhonePeDiagnostic {
  const checks: string[] = [];
  const problems: string[] = [];
  const environment = process.env.PHONEPE_ENVIRONMENT === "production" ? "production" : "sandbox";
  checks.push(`Environment: ${environment}`);
  for (const key of [
    "PHONEPE_CLIENT_ID",
    "PHONEPE_CLIENT_VERSION",
    "PHONEPE_CLIENT_SECRET",
  ] as const) {
    if (process.env[key]?.trim()) checks.push(`${key}: configured`);
    else problems.push(`${key} is missing`);
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!appUrl) problems.push("NEXT_PUBLIC_APP_URL is missing");
  else {
    checks.push(`Application URL: ${appUrl}`);
    if (environment === "production" && !appUrl.startsWith("https://"))
      problems.push("Production PhonePe requires a public HTTPS application URL");
    if (environment === "production" && /localhost|127\.0\.0\.1/.test(appUrl))
      problems.push("Production payments cannot be initiated from localhost");
  }
  if (process.env.PHONEPE_WEBHOOK_USERNAME?.trim() && process.env.PHONEPE_WEBHOOK_PASSWORD?.trim())
    checks.push("SHA webhook credentials: configured");
  else
    problems.push(
      "PhonePe webhook username/password are missing; payment creation may work, but webhook confirmation will fail",
    );
  return { ok: problems.length === 0, checks, problems };
}
