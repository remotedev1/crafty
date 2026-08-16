import { NextResponse } from "next/server";

import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { diagnosePhonePeConfiguration } from "@/modules/commerce/phonepe-diagnostics";

export async function GET() {
  await requirePermission(PERMISSIONS.ordersManage, "/admin/orders");
  return NextResponse.json(diagnosePhonePeConfiguration(), {
    headers: { "cache-control": "no-store" },
  });
}
