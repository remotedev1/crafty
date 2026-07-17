import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import {
  bulkUpdateProducts,
  BulkProductError,
  type BulkProductOperation,
} from "@/modules/products/bulk";

function parseOperation(body: Record<string, unknown>): BulkProductOperation {
  const type = body.type;
  if (type === "SET_STATUS" && ["DRAFT", "PUBLISHED", "HIDDEN"].includes(String(body.status))) {
    return { type, status: String(body.status) as "DRAFT" | "PUBLISHED" | "HIDDEN" };
  }
  if (type === "SET_FEATURED" && typeof body.featured === "boolean")
    return { type, featured: body.featured };
  if (type === "ADD_CATEGORY" && typeof body.categoryId === "string" && body.categoryId)
    return { type, categoryId: body.categoryId };
  if (type === "ADJUST_PRICE" && typeof body.percentage === "number")
    return { type, percentage: body.percentage };
  if (type === "ARCHIVE" || type === "RESTORE") return { type };
  throw new BulkProductError("Choose a valid bulk operation.");
}

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }

  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.productsManage))
    return Response.json(
      { error: "You do not have permission to manage products." },
      { status: 403 },
    );
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const ids = Array.isArray(body.ids)
      ? body.ids.filter((id): id is string => typeof id === "string")
      : [];
    const count = await bulkUpdateProducts(ids, parseOperation(body), access.user.id);
    return Response.json({ count });
  } catch (error) {
    if (error instanceof BulkProductError)
      return Response.json({ error: error.message }, { status: error.statusCode });
    console.error("Bulk product operation failed", error);
    return Response.json({ error: "The bulk operation could not be completed." }, { status: 500 });
  }
}
