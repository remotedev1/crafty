"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { parseEventDate, parseEventGallery, validateEventMapUrl } from "./validation";

function clean(form: FormData, key: string, max: number): string {
  return String(form.get(key) ?? "").trim().slice(0, max);
}
function optional(form: FormData, key: string, max: number): string | null {
  return clean(form, key, max) || null;
}

export async function saveStallEvent(form: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.settingsManage, "/admin/stall-events");
  const id = optional(form, "id", 80);
  const title = clean(form, "title", 140);
  const description = clean(form, "description", 5000);
  if (title.length < 3 || description.length < 10) throw new Error("Enter a title and a detailed description");
  const startsAt = parseEventDate(clean(form, "startsAt", 40));
  const endsAt = parseEventDate(clean(form, "endsAt", 40));
  if (startsAt && endsAt && endsAt <= startsAt) throw new Error("Event end must be after the start");
  const images = parseEventGallery(clean(form, "imagesJson", 26001));
  const status = clean(form, "status", 20);
  if (!["DRAFT", "PUBLISHED", "CANCELLED"].includes(status)) throw new Error("Invalid event status");
  if (status === "PUBLISHED" && (!startsAt || !optional(form, "venue", 200) || images.length === 0))
    throw new Error("Published events need a date, venue, and at least one image");

  const data = {
    title, description, status, startsAt, endsAt, images,
    venue: optional(form, "venue", 200), city: optional(form, "city", 120),
    address: optional(form, "address", 500),
    mapsUrl: validateEventMapUrl(optional(form, "mapsUrl", 2048)),
    stallNumber: optional(form, "stallNumber", 80),
  };
  await prisma.$transaction(async (tx) => {
    const event = id
      ? await tx.stallEvent.update({ where: { id }, data })
      : await tx.stallEvent.create({ data });
    await tx.auditLog.create({ data: {
      action: id ? "UPDATE" : "CREATE", entity: "stall-event", entityId: event.id,
      userId: access.user.id, metadata: { status, imageCount: images.length },
    } });
  });
  revalidatePath("/");
  revalidatePath("/admin/stall-events");
}

export async function deleteStallEvent(form: FormData): Promise<void> {
  const access = await requirePermission(PERMISSIONS.settingsManage, "/admin/stall-events");
  const id = clean(form, "id", 80);
  if (!id) throw new Error("Event ID required");
  await prisma.$transaction(async (tx) => {
    await tx.stallEvent.delete({ where: { id } });
    await tx.auditLog.create({ data: {
      action: "DELETE", entity: "stall-event", entityId: id, userId: access.user.id,
    } });
  });
  revalidatePath("/");
  revalidatePath("/admin/stall-events");
}
