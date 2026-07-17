import { FolderIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export function ModulePlaceholder({
  title,
  description,
  milestone,
  capabilities,
}: Readonly<{
  title: string;
  description: string;
  milestone: string;
  capabilities: readonly string[];
}>) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Administration"
        title={title}
        description={description}
        action={<Badge tone="primary">Planned for {milestone}</Badge>}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_22rem]">
        <EmptyState
          icon={<FolderIcon />}
          title={`${title} foundation is ready`}
          description="Routing, responsive navigation, authorization, loading states, and page structure are already connected. Business CRUD arrives in its scheduled milestone."
        />

        <aside className="rounded-3xl border bg-surface p-6 shadow-card">
          <h2 className="font-display text-xl font-semibold">Planned capabilities</h2>
          <ul className="mt-5 space-y-3 text-sm text-muted-foreground">
            {capabilities.map((capability) => (
              <li key={capability} className="flex gap-3">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" />
                <span>{capability}</span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </div>
  );
}
