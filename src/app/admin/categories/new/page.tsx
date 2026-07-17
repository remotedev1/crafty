import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { createCategoryAction } from "@/modules/categories/actions";
import { initialCategoryActionState } from "@/modules/categories/state";
import { CategoryForm } from "@/modules/categories/components/category-form";
import { listCategoryOptions } from "@/modules/categories/repository";

export default async function NewCategoryPage() {
  await requirePermission(PERMISSIONS.categoriesManage, "/admin/categories/new");
  const parentOptions = await listCategoryOptions();

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Catalog structure"
        title="Create category"
        description="Add a root category or place a new category anywhere inside the existing jewellery hierarchy."
      />
      <CategoryForm
        action={createCategoryAction}
        initialState={initialCategoryActionState}
        category={null}
        parentOptions={parentOptions}
      />
    </div>
  );
}
