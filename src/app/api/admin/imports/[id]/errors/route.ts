import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { createImportErrorCsv } from "@/modules/imports/repository";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.importsRead)) {
    return Response.json(
      { error: "You do not have permission to view import errors." },
      { status: 403 },
    );
  }
  const { id } = await context.params;
  const csv = await createImportErrorCsv(id);
  if (csv === null) return Response.json({ error: "Import not found." }, { status: 404 });
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="crafty-import-${id}-errors.csv"`,
      "cache-control": "private, no-store",
    },
  });
}
