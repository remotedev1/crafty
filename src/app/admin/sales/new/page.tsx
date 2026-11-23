import Link from "next/link";
import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { SaleForm } from "@/modules/sales/components/sale-form";
import { listSellableVariants } from "@/modules/sales/repository";

export default async function NewSalePage() {
  await requirePermission(PERMISSIONS.salesManage, "/admin/sales/new");
  const variants = await listSellableVariants();
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Sales operations"
        title="Create draft sale"
        description="Capture the customer, variants, prices, payment, and sales channel. Reserve or complete stock after reviewing the draft."
        action={<Link href="/admin/sales" className="inline-flex min-h-11 items-center rounded-xl border px-5 text-sm font-semibold hover:bg-surface-muted">All sales</Link>}
      />
      <SaleForm variants={variants} />
    </div>
  );
}
