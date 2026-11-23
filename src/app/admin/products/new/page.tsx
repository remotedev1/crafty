import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { createProductAction } from "@/modules/products/actions";
import { ProductForm } from "@/modules/products/components/product-form";
import { getProductEditorOptions } from "@/modules/products/repository";
import { initialProductActionState } from "@/modules/products/state";
import { safeProductListReturnTo } from "@/modules/products/list-context";

export default async function NewProductPage({ searchParams }: Readonly<{ searchParams: Promise<Record<string, string | string[] | undefined>> }>) {
  await requirePermission(PERMISSIONS.productsManage, "/admin/products/new");
  const [options, query] = await Promise.all([getProductEditorOptions(), searchParams]);
  const returnTo = safeProductListReturnTo(query.returnTo);
  return (
    <div className="space-y-6">
      <Link href={returnTo} className="inline-flex min-h-9 items-center text-sm font-semibold text-primary hover:underline">← Back to products</Link>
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
        returnTo={returnTo}
      />
    </div>
  );
}
