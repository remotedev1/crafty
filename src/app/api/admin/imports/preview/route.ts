import { isSameOriginMutation } from "@/lib/request-security";
import { getCurrentAccess, hasPermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { CsvParseError } from "@/modules/imports/csv";
import { ProductImportError, previewProductImport } from "@/modules/imports/service";
import { ImportValidationError } from "@/modules/imports/validation";

export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) {
    return Response.json({ error: "Cross-origin requests are not allowed." }, { status: 403 });
  }

  const access = await getCurrentAccess();
  if (!access) return Response.json({ error: "Authentication required." }, { status: 401 });
  if (!hasPermission(access, PERMISSIONS.importsManage)) {
    return Response.json(
      { error: "You do not have permission to create imports." },
      { status: 403 },
    );
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return Response.json({ error: "Choose a CSV file." }, { status: 400 });
    }
    const id = await previewProductImport({
      filename: file.name,
      sizeBytes: file.size,
      text: await file.text(),
      actorId: access.user.id,
    });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    if (error instanceof ProductImportError) {
      return Response.json(
        {
          error: error.message,
          ...(error.existingJobId ? { existingJobId: error.existingJobId } : {}),
        },
        { status: error.statusCode },
      );
    }
    if (error instanceof CsvParseError || error instanceof ImportValidationError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    console.error("Product import preview failed", error);
    return Response.json({ error: "The CSV could not be validated." }, { status: 500 });
  }
}
