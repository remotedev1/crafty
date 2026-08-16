import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const asset = await prisma.brandAsset.findUnique({
    where: { key: "logo" },
    select: { mimeType: true, data: true, updatedAt: true },
  });

  if (!asset) return new Response(null, { status: 404 });
  const body = new Blob([asset.data], { type: asset.mimeType });
  return new Response(body, {
    headers: {
      "Content-Type": asset.mimeType,
      "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
      "Last-Modified": asset.updatedAt.toUTCString(),
    },
  });
}
