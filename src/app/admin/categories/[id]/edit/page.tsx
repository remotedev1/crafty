import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateCategoryAction } from "@/modules/categories/actions";
import { initialCategoryActionState } from "@/modules/categories/state";
import { CategoryForm } from "@/modules/categories/components/category-form";
import { getCategoryForEditor, listCategoryOptions } from "@/modules/categories/repository";

export default async function EditCategoryPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.categoriesManage, `/admin/categories/${id}/edit`);
  const category = await getCategoryForEditor(id);
  if (!category || category.status === "ARCHIVED") notFound();

  const [parentOptions, query] = await Promise.all([
    listCategoryOptions(category.path),
    searchParams,
  ]);
  const action = updateCategoryAction.bind(null, id);
  const saved = query.saved === "1";
  const created = query.created === "1";

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog structure"
        title={`Edit ${category.name}`}
        description={`Current catalog path: ${category.path}`}
      />

      {saved || created ? (
        <div
          role="status"
          className="rounded-2xl border border-success/25 bg-success-soft p-4 text-sm text-success"
        >
          <p className="font-bold">{created ? "Category created" : "Changes saved"}</p>
          <p className="mt-1">The category hierarchy and catalog cache have been refreshed.</p>
        </div>
      ) : null}

      <CategoryForm
        action={action}
        initialState={initialCategoryActionState}
        category={category}
        parentOptions={parentOptions}
      />
    </div>
  );
}
