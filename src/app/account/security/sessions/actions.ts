"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { requireSession } from "@/modules/auth/access";

export async function revokeAccountSession(formData: FormData) {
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
    headers: await headers(),
  });

  redirect("/account/security/sessions?revoked=1");
}
