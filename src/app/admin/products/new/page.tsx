import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { createProductAction } from "@/modules/products/actions";
import { ProductForm } from "@/modules/products/components/product-form";
import { getProductEditorOptions } from "@/modules/products/repository";
import { initialProductActionState } from "@/modules/products/state";

export default async function NewProductPage() {
  await requirePermission(PERMISSIONS.productsManage, "/admin/products/new");
  const options = await getProductEditorOptions();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Product information management"
        title="Create product"
        description="Create the product identity, catalog relationships, priced variants, gallery, publishing controls, and SEO data in one transactional workflow."
      />
      <ProductForm
        action={createProductAction}
        initialState={initialProductActionState}
        product={null}
        options={options}
      />
    </div>
  );
}
