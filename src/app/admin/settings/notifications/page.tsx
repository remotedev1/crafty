import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";
import { NotificationSettingsForm } from "@/modules/settings/components/notification-form";
import { getNotificationSettings, listNotificationDeliveries } from "@/modules/settings/repository";

export default async function NotificationSettingsPage() {
  await requirePermission(PERMISSIONS.notificationsManage, "/admin/settings/notifications");
  const [settings, deliveries] = await Promise.all([
    getNotificationSettings(),
    listNotificationDeliveries(),
  ]);
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Operational delivery"
        title="Notification preferences"
        description="Configure signed outbound webhook events and review the most recent delivery attempts."
      />
      <NotificationSettingsForm settings={settings} />
      <section className="rounded-3xl border bg-surface p-6 shadow-card">
        <h2 className="font-display text-2xl">Recent delivery history</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="pb-3">Event</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">HTTP</th>
                <th className="pb-3">Created</th>
                <th className="pb-3">Error</th>
              </tr>
            </thead>
            <tbody>
              {deliveries.map((item) => (
                <tr key={item.id} className="border-b last:border-0">
                  <td className="py-4 font-semibold">{item.eventType.replaceAll("_", " ")}</td>
                  <td className="py-4">
                    <Badge
                      tone={
                        item.status === "SENT"
                          ? "success"
                          : item.status === "FAILED"
                            ? "danger"
                            : "neutral"
                      }
                    >
                      {item.status}
                    </Badge>
                  </td>
                  <td className="py-4">{item.responseCode ?? "—"}</td>
                  <td className="py-4">{item.createdAt.toLocaleString("en-IN")}</td>
                  <td className="max-w-xs truncate py-4 text-muted-foreground">
                    {item.errorMessage ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!deliveries.length ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No notification attempts have been recorded.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}
