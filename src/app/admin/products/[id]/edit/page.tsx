import { notFound } from "next/navigation";
import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { ProductStatusBadge } from "@/modules/products/components/status-badge";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateProductAction } from "@/modules/products/actions";
import { ProductForm } from "@/modules/products/components/product-form";
import { getProductEditorOptions, getProductForEditor } from "@/modules/products/repository";
import { initialProductActionState } from "@/modules/products/state";
import { safeProductListReturnTo } from "@/modules/products/list-context";

export default async function EditProductPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<Readonly<Record<string, string | string[] | undefined>>>;
}>) {
  const { id } = await params;
  await requirePermission(PERMISSIONS.productsManage, `/admin/products/${id}/edit`);
  const [product, options, query] = await Promise.all([
    getProductForEditor(id),
    getProductEditorOptions(),
    searchParams,
  ]);
  if (!product || product.deletedAt) notFound();
  const action = updateProductAction.bind(null, id);
  const saved = query.saved === "1";
  const created = query.created === "1";
  const returnTo = safeProductListReturnTo(query.returnTo);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={returnTo} className="inline-flex min-h-9 items-center text-sm font-semibold text-primary hover:underline">← Back to products</Link>
        <ProductStatusBadge status={product.status} />
      </div>
      <PageHeader
        eyebrow="Product information management"
        title={`Edit ${product.name}`}
        description={`SKU ${product.baseSku} · Storefront path /products/${product.slug}`}
      />
      {saved || created ? (
        <div
          role="status"
          className="rounded-2xl border border-success/25 bg-success-soft p-4 text-sm text-success"
        >
          <p className="font-bold">{created ? "Product created" : "Changes saved"}</p>
          <p className="mt-1">Product administration and affected catalog paths were refreshed.</p>
        </div>
      ) : null}
      <ProductForm
        action={action}
        initialState={initialProductActionState}
        product={product}
        options={options}
        returnTo={returnTo}
      />
    </div>
  );
}
