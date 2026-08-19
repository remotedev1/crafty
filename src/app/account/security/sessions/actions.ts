"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { isSameOriginMutation } from "@/lib/request-security";
import { requireSession } from "@/modules/auth/access";

export async function revokeAccountSession(formData: FormData) {
  const requestHeaders = await headers();
  const configuredUrl = process.env.APP_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  let protocol = new URL(configuredUrl).protocol;
  if (process.env.TRUST_PROXY === "1") {
    const forwardedProto = requestHeaders.get("x-forwarded-proto")?.split(",")[0]?.trim();
    if (forwardedProto === "http" || forwardedProto === "https") protocol = `${forwardedProto}:`;
  }
  const requestHost =
    (process.env.TRUST_PROXY === "1"
      ? requestHeaders.get("x-forwarded-host")?.split(",")[0]?.trim()
      : undefined) ?? requestHeaders.get("host") ?? new URL(configuredUrl).host;
  const originProbe = new Request(`${protocol}//${requestHost}/account/security/sessions`, {
    headers: requestHeaders,
  });
  if (!isSameOriginMutation(originProbe)) redirect("/account/security/sessions?error=invalid-origin");
  const access = await requireSession("/account/security/sessions");
  const sessionId = String(formData.get("sessionId") ?? "").trim();

  if (!sessionId || sessionId === access.sessionId) {
    redirect("/account/security/sessions?error=invalid-session");
  }

  const target = await prisma.session.findFirst({
    where: {
      id: sessionId,
      userId: access.user.id,
      expiresAt: { gt: new Date() },
    },
    select: { token: true },
  });

  if (!target) {
    redirect("/account/security/sessions?error=session-not-found");
  }

  await auth.api.revokeSession({
    body: { token: target.token },
    headers: requestHeaders,
  });

  redirect("/account/security/sessions?revoked=1");
}
