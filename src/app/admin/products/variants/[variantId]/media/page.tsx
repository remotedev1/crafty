import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { updateVariantMediaAction } from "@/modules/products/actions";
import { VariantMediaEditor } from "@/modules/products/components/variant-media-editor";
import { getVariantMediaEditorData } from "@/modules/products/repository";
import { initialProductActionState } from "@/modules/products/state";

export default async function VariantMediaPage({
  params,
  searchParams,
}: Readonly<{
  params: Promise<{ variantId: string }>;
  searchParams: Promise<{ saved?: string }>;
}>) {
  const { variantId } = await params;
  await requirePermission(
    PERMISSIONS.productsManage,
    `/admin/products/variants/${variantId}/media`,
  );
  const [variant, query] = await Promise.all([getVariantMediaEditorData(variantId), searchParams]);
  if (!variant) notFound();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Variant media"
        title={`${variant.product.name} - ${variant.name}`}
        description={`SKU ${variant.sku}. Variant images override the product gallery only when present.`}
      />
      <Link
        href={`/admin/products/${variant.product.id}/edit`}
        className="text-sm font-bold underline"
      >
        Back to product editor
      </Link>
      {query.saved === "1" ? (
        <p className="rounded-xl bg-success-soft p-4 text-sm text-success">
          Variant gallery saved and storefront paths refreshed.
        </p>
      ) : null}
      <VariantMediaEditor
        action={updateVariantMediaAction.bind(null, variantId)}
        initialState={initialProductActionState}
        initialMedia={variant.media}
      />
    </div>
  );
}
