import { Buffer } from "node:buffer";

import { NextResponse } from "next/server";

import { getServerEnvironment } from "@/config/env";
import { getCurrentAccess } from "@/modules/auth/access";
import { isSameOriginMutation } from "@/lib/request-security";
import { prisma } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { consumeEnquiryRateLimit } from "@/modules/enquiries/rate-limit";
import { REVIEW_IMAGE_MAX_BYTES, REVIEW_MAX_IMAGES } from "@/modules/reviews/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);

function clientIp(request: Request): string {
  return (
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip")?.trim() ||
    "unknown"
  );
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request))
    return NextResponse.json({ error: "Cross-origin upload rejected." }, { status: 403 });
  const access = await getCurrentAccess();
  if (!access)
    return NextResponse.json({ error: "Sign in before uploading review images." }, { status: 401 });
  if (
    !(await consumeEnquiryRateLimit(`review-upload:${access.user.id}:${clientIp(request)}`, {
      limit: REVIEW_MAX_IMAGES * 5,
      windowMs: 15 * 60 * 1000,
    }))
  ) {
    return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });
  }
  const environment = getServerEnvironment();
  if (!environment.imageKitPrivateKey)
    return NextResponse.json(
      { error: "Review image uploads are not configured." },
      { status: 503 },
    );
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }
  const file = formData.get("file");
  const productId =
    typeof formData.get("productId") === "string" ? String(formData.get("productId")).trim() : "";
  if (!(file instanceof File) || !productId)
    return NextResponse.json({ error: "Choose a product and image." }, { status: 400 });
  if (!allowedTypes.has(file.type))
    return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or AVIF image." }, { status: 400 });
  if (file.size <= 0 || file.size > REVIEW_IMAGE_MAX_BYTES)
    return NextResponse.json({ error: "Images must be 4 MB or smaller." }, { status: 400 });
  const [product] = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT "id" FROM "product" WHERE "id" = ${productId} AND "deletedAt" IS NULL
      AND (("status" = 'PUBLISHED' AND ("publishedAt" IS NULL OR "publishedAt" <= NOW()))
        OR ("status" = 'SCHEDULED' AND "scheduledAt" <= NOW())) LIMIT 1
  `);
  if (!product)
    return NextResponse.json({ error: "This product is unavailable." }, { status: 404 });
  const now = new Date();
  const folder = `/crafty/reviews/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const upload = new FormData();
  upload.set("file", file);
  upload.set("fileName", file.name.slice(0, 180));
  upload.set("folder", folder);
  upload.set("useUniqueFileName", "true");
  upload.set("tags", "crafty,review,customer");
  const authorization = Buffer.from(`${environment.imageKitPrivateKey}:`).toString("base64");
  try {
    const response = await fetch("https://upload.imagekit.io/api/v1/files/upload", {
      method: "POST",
      headers: { authorization: `Basic ${authorization}` },
      body: upload,
      signal: AbortSignal.timeout(25_000),
    });
    const body = (await response.json()) as {
      fileId?: string;
      name?: string;
      url?: string;
      thumbnailUrl?: string;
      filePath?: string;
      size?: number;
      message?: string;
    };
    if (!response.ok || !body.fileId || !body.url || !body.filePath || !body.name) {
      return NextResponse.json(
        { error: body.message || "ImageKit could not store this image." },
        { status: 502 },
      );
    }
    return NextResponse.json({
      fileId: body.fileId,
      name: body.name,
      url: body.url,
      ...(body.thumbnailUrl ? { thumbnailUrl: body.thumbnailUrl } : {}),
      filePath: body.filePath,
      mimeType: file.type,
      sizeBytes: body.size ?? file.size,
    });
  } catch (error) {
    console.error("Review image upload failed", error);
    return NextResponse.json(
      { error: "The image upload failed. Please try again." },
      { status: 502 },
    );
  }
}
