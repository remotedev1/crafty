import { PageHeader } from "@/components/ui/page-header";
import { requirePermission } from "@/modules/auth/access";
import { PERMISSIONS } from "@/modules/auth/permissions";

import { LiveTestConsole } from "./live-test-console";

export default async function AdminTestingPage() {
  await requirePermission(PERMISSIONS.adminAccess, "/admin/testing");
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Quality assurance"
        title="Business test console"
        description="Run the real database integration suites against the demo environment and watch results update while Vitest is executing."
      />
      <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        This console intentionally performs database mutations. Enable it only for the demo/test
        environment with <code>ENABLE_ADMIN_TEST_RUNNER=1</code>. Execution requires a Super Admin
        account and is disabled in production.
      </div>
      <LiveTestConsole />
    </div>
  );
}
