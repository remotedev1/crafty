import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { createProductImportTemplate } from "@/modules/imports/csv";

export async function GET() {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.importsRead)) {
    return Response.json(
      { error: "You do not have permission to download import templates." },
      { status: 403 },
    );
  }
  return new Response(createProductImportTemplate(), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="crafty-product-import-template.csv"',
      "cache-control": "private, no-store",
    },
  });
}
