"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

export async function updateErrorStatus(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.errorsManage, "/admin/errors");
  const id = String(formData.get("id") ?? "");
  const status = String(formData.get("status") ?? "");
  if (!id || !["OPEN", "INVESTIGATING", "RESOLVED", "IGNORED"].includes(status)) return;
  await prisma.$transaction(async (tx) => {
    const before = await tx.errorEvent.findUnique({ where: { id }, select: { status: true } });
    if (!before) return;
    await tx.errorEvent.update({
      where: { id },
      data: {
        status: status as "OPEN" | "INVESTIGATING" | "RESOLVED" | "IGNORED",
        resolvedAt: status === "RESOLVED" ? new Date() : null,
      },
    });
    await tx.auditLog.create({
      data: {
        action: "UPDATE",
        entity: "ErrorEvent",
        entityId: id,
        userId: access.user.id,
        metadata: { from: before.status, to: status },
      },
    });
  });
  revalidatePath("/admin/errors");
}

export async function purgeOldResolvedErrors(formData: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.errorsPurge, "/admin/errors");
  const days = Math.max(30, Math.min(365, Number(formData.get("days") ?? 90)));
  const cutoff = new Date(Date.now() - days * 86_400_000);
  await prisma.$transaction(async (tx) => {
    const count = await tx.errorEvent.count({
      where: { status: { in: ["RESOLVED", "IGNORED"] }, lastSeenAt: { lt: cutoff } },
    });
    await tx.errorEvent.deleteMany({
      where: { status: { in: ["RESOLVED", "IGNORED"] }, lastSeenAt: { lt: cutoff } },
    });
    await tx.auditLog.create({
      data: {
        action: "DELETE",
        entity: "ErrorEventRetention",
        userId: access.user.id,
        metadata: { deletedCount: count, cutoff: cutoff.toISOString(), retentionDays: days },
      },
    });
  });
  revalidatePath("/admin/errors");
}
