import { Buffer } from "node:buffer";

import { NextResponse } from "next/server";

import { getServerEnvironment } from "@/config/env";
import { isSameOriginMutation } from "@/lib/request-security";
import {
  ENQUIRY_ATTACHMENT_MAX_BYTES,
  ENQUIRY_MAX_ATTACHMENTS,
} from "@/modules/enquiries/constants";
import { consumeEnquiryRateLimit } from "@/modules/enquiries/rate-limit";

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
  if (!isSameOriginMutation(request)) {
    return NextResponse.json({ error: "Cross-origin upload rejected." }, { status: 403 });
  }
  const ip = clientIp(request);
  if (
    !(await consumeEnquiryRateLimit(`upload:${ip}`, {
      limit: ENQUIRY_MAX_ATTACHMENTS * 4,
      windowMs: 15 * 60 * 1000,
    }))
  ) {
    return NextResponse.json({ error: "Upload limit reached. Try again later." }, { status: 429 });
  }
  const environment = getServerEnvironment();
  if (!environment.imageKitPrivateKey) {
    return NextResponse.json({ error: "Reference uploads are not configured." }, { status: 503 });
  }
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  }
  if (!allowedTypes.has(file.type)) {
    return NextResponse.json({ error: "Use a JPEG, PNG, WebP, or AVIF image." }, { status: 400 });
  }
  if (file.size <= 0 || file.size > ENQUIRY_ATTACHMENT_MAX_BYTES) {
    return NextResponse.json({ error: "Images must be 5 MB or smaller." }, { status: 400 });
  }
  const now = new Date();
  const folder = `/crafty/enquiries/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const upload = new FormData();
  upload.set("file", file);
  upload.set("fileName", file.name.slice(0, 180));
  upload.set("folder", folder);
  upload.set("useUniqueFileName", "true");
  upload.set("tags", "crafty,enquiry,reference");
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
      thumbnailUrl: body.thumbnailUrl,
      filePath: body.filePath,
      mimeType: file.type,
      sizeBytes: body.size ?? file.size,
    });
  } catch (error) {
    console.error("Reference image upload failed", error);
    return NextResponse.json(
      { error: "The image upload failed. Please try again." },
      { status: 502 },
    );
  }
}
