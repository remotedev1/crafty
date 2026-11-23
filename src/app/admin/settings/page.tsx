import Link from "next/link";

import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

const cards = [
  ["Public stall events", "/admin/stall-events", "Manage upcoming markets, publish confirmed venues, and organize event photographs."],
  [
    "Business profile",
    "/admin/settings/business",
    "Brand identity, regional defaults, contacts, address, storefront assets, and announcement text.",
  ],
  [
    "Online commerce",
    "/admin/settings/commerce",
    "PhonePe checkout, shipping, tax, stock reservation, and extensible payment providers.",
  ],
  [
    "Notifications",
    "/admin/settings/notifications",
    "Signed webhook delivery, event preferences, test delivery, and recent delivery history.",
  ],
  [
    "Maintenance",
    "/admin/settings/maintenance",
    "Pause the public catalogue safely, schedule a window, and control search indexing.",
  ],
  [
    "Media library",
    "/admin/media",
    "Browse, upload, synchronize, copy, and safely remove ImageKit assets.",
  ],
] as const;

export default async function SettingsPage() {
  await requirePermission(PERMISSIONS.settingsManage, "/admin/settings");
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Application configuration"
        title="Settings"
        description="Manage Crafty’s business identity, operational notifications, media assets, and public availability from audited server-side workflows."
      />
      <div className="grid gap-5 md:grid-cols-2">
        {cards.map(([title, href, description]) => (
          <Link
            key={href}
            href={href}
            className="rounded-3xl border bg-surface p-6 shadow-card transition hover:-translate-y-0.5 hover:border-primary/40"
          >
            <h2 className="font-display text-2xl">{title}</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">{description}</p>
            <span className="mt-5 inline-flex text-sm font-bold text-primary">Open settings →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
