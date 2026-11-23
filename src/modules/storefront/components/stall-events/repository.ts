import { prisma } from "@/lib/db";
import type { StallEvent } from "./events";

type EventImage = StallEvent["images"][number];

function parseImages(input: unknown): EventImage[] {
  if (!Array.isArray(input)) return [];
  return input.filter((item): item is EventImage =>
    typeof item === "object" && item !== null &&
    typeof item.src === "string" && (item.src.startsWith("/") && !item.src.startsWith("//") || /^https:\/\//.test(item.src)) &&
    typeof item.alt === "string" && item.alt.length > 0,
  );
}

/** Only explicitly published records with a real image are displayed publicly. */
export async function getPublishedStallEvents(): Promise<StallEvent[]> {
  const rows = await prisma.stallEvent.findMany({
    where: { status: "PUBLISHED" },
    orderBy: [{ startsAt: "asc" }, { createdAt: "desc" }],
    take: 12,
  });
  return rows.flatMap((row) => {
    const images = parseImages(row.images);
    if (images.length === 0) return [];
    const now = Date.now();
    const status: StallEvent["status"] = row.endsAt && row.endsAt.getTime() < now ? "past" : "upcoming";
    return [{
      id: row.id, title: row.title, description: row.description, status,
      venue: row.venue ?? undefined, city: row.city ?? undefined,
      address: row.address ?? undefined, mapsUrl: row.mapsUrl ?? undefined,
      startsAt: row.startsAt?.toISOString(), endsAt: row.endsAt?.toISOString(),
      stallNumber: row.stallNumber ?? undefined, images,
    }];
  });
}
