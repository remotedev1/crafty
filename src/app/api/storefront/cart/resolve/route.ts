import { NextResponse } from "next/server";
import { getCurrentAccess } from "@/modules/auth/access";
import { getSafeCommerceSettings, resolveCart } from "@/modules/commerce/repository";
import { normalizeCartLines } from "@/modules/commerce/validation";
export async function POST(request: Request) {
  if (!(await getCurrentAccess())) return NextResponse.json({ error: "Sign in to view prices." }, { status: 401, headers: { "Cache-Control": "private, no-store" } });
  try {
    const settings = await getSafeCommerceSettings();
    const payload = (await request.json()) as { lines?: unknown };
    return NextResponse.json(
      await resolveCart(normalizeCartLines(payload.lines, settings.maximumItemQuantity)),
    );
  } catch {
    return NextResponse.json(
      { lines: [], subtotalInPaise: 0, itemCount: 0, hasIssues: true },
      { status: 200 },
    );
  }
}
