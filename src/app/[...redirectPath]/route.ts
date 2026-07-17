import { NextResponse, type NextRequest } from "next/server";

import { recordSeoRedirectHit, resolveSeoRedirect } from "@/modules/seo/repository";
import { normalizePath } from "@/modules/seo/validation";

export const dynamic = "force-dynamic";

function notFoundResponse() {
  return new NextResponse(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex"><title>Page not found | Crafty</title></head><body><main><h1>Page not found</h1><p>The requested Crafty page does not exist.</p><p><a href="/">Return home</a></p></main></body></html>',
    {
      status: 404,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "x-robots-tag": "noindex, nofollow",
      },
    },
  );
}

export async function GET(
  request: NextRequest,
  { params }: Readonly<{ params: Promise<{ redirectPath: string[] }> }>,
) {
  const { redirectPath } = await params;
  const sourcePath = normalizePath(`/${redirectPath.join("/")}`);
  let managed;
  try {
    managed = await resolveSeoRedirect(sourcePath);
  } catch (error) {
    console.error("Unable to resolve managed redirect", error);
    return notFoundResponse();
  }
  if (!managed) return notFoundResponse();

  await recordSeoRedirectHit(managed.id).catch((error: unknown) => {
    console.error("Unable to record redirect hit", error);
  });

  const destination = new URL(
    managed.destinationPath,
    process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin,
  );
  if (managed.preserveQuery) {
    request.nextUrl.searchParams.forEach((value, key) =>
      destination.searchParams.append(key, value),
    );
  }
  return NextResponse.redirect(destination, managed.statusCode);
}
