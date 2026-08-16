import { prisma } from "@/lib/db";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

import { assignUserRoleAction, changeUserStatusAction, removeUserRoleAction } from "./actions";

type UsersPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const SUCCESS_MESSAGES: Record<string, string> = {
  "status-updated": "Account status updated. Existing sessions for that user were revoked.",
  "role-assigned": "Role assigned. Existing sessions for that user were revoked.",
  "role-removed": "Role removed. Existing sessions for that user were revoked.",
};

const ERROR_MESSAGES: Record<string, string> = {
  protected_super_admin: "Only a Super Admin may manage a Super Admin account or role.",
  self_status_change: "You cannot deactivate or suspend your own signed-in account.",
  self_super_admin_removal: "You cannot remove your own Super Admin role.",
  last_active_super_admin: "At least one active Super Admin must remain.",
  "user-not-found": "The selected user no longer exists.",
  "role-not-found": "The selected role no longer exists.",
  "invalid-status": "The selected account status is invalid.",
  "invalid-input": "Required user-management information was missing.",
  "operation-failed": "The user-management operation could not be completed.",
};

function roleBadgeClass(roleKey: string) {
  return roleKey === ROLE_KEYS.superAdmin
    ? "border-amber-300 bg-amber-50 text-amber-900"
    : "border-border bg-surface-muted text-foreground";
}

export default async function UsersPage({ searchParams }: UsersPageProps) {
  const access = await requirePermission(PERMISSIONS.usersRead, "/admin/users");
  const params = (await searchParams) ?? {};
  const operation = typeof params.operation === "string" ? params.operation : null;

  const canManageUsers = hasPermission(access, PERMISSIONS.usersManage);
  const canManageRoles = hasPermission(access, PERMISSIONS.rolesManage);
  const canManageProtectedRoles = access.user.roles.includes(ROLE_KEYS.superAdmin);

  const [users, roles] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        status: true,
        emailVerified: true,
        createdAt: true,
        sessions: {
          where: { expiresAt: { gt: new Date() } },
          select: { id: true },
        },
        roles: {
          select: {
            role: {
              select: {
                id: true,
                key: true,
                name: true,
              },
            },
          },
        },
      },
    }),
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: {
        id: true,
        key: true,
        name: true,
        description: true,
        isSystem: true,
      },
    }),
  ]);

  const successMessage = operation ? SUCCESS_MESSAGES[operation] : null;
  const errorMessage = operation ? ERROR_MESSAGES[operation] : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-semibold">Users and staff</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Review customer and staff access. Status or role changes revoke the affected user&apos;s
            active sessions so new authorization takes effect from a fresh sign-in.
          </p>
        </div>
        <div className="rounded-2xl border bg-surface-muted px-4 py-3 text-sm">
          <span className="font-bold">{users.length}</span>{" "}
          <span className="text-muted-foreground">accounts</span>
        </div>
      </header>

      {successMessage ? (
        <p role="status" className="rounded-2xl border bg-surface px-5 py-4 text-sm font-semibold">
          {successMessage}
        </p>
      ) : null}

      {errorMessage ? (
        <p
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm font-semibold text-red-800"
        >
          {errorMessage}
        </p>
      ) : null}

      <section
        className="rounded-3xl border bg-surface p-5 sm:p-6"
        aria-label="User management safeguards"
      >
        <h2 className="text-lg font-semibold">Access safeguards</h2>
        <div className="mt-3 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
          <p>Super Admin access is protected from non-Super-Admin management.</p>
          <p>The signed-in Super Admin cannot demote or deactivate themselves.</p>
          <p>Crafty prevents removal or deactivation of the last active Super Admin.</p>
        </div>
      </section>

      <div className="overflow-x-auto rounded-3xl border bg-surface">
        <table className="w-full min-w-[1040px] text-sm">
          <thead className="border-b bg-surface-muted">
            <tr>
              <th className="px-5 py-4 text-left">User</th>
              <th className="px-5 py-4 text-left">Roles</th>
              <th className="px-5 py-4 text-left">Status</th>
              <th className="px-5 py-4 text-left">Verification</th>
              <th className="px-5 py-4 text-left">Sessions</th>
              <th className="px-5 py-4 text-left">Access management</th>
            </tr>
          </thead>

          <tbody>
            {users.map((user) => {
              const assignedRoleIds = new Set(user.roles.map(({ role }) => role.id));
              const availableRoles = roles.filter(
                (role) =>
                  !assignedRoleIds.has(role.id) &&
                  (role.key !== ROLE_KEYS.superAdmin || canManageProtectedRoles),
              );
              const isSelf = user.id === access.user.id;
              const isProtectedTarget = user.roles.some(
                ({ role }) => role.key === ROLE_KEYS.superAdmin,
              );
              const canMutateTarget = !isProtectedTarget || canManageProtectedRoles;

              return (
                <tr
                  key={user.id}
                  className="border-b align-top last:border-0"
                  data-testid="admin-user-row"
                >
                  <td className="px-5 py-5">
                    <strong className="block">{user.name}</strong>
                    <span className="mt-1 block text-muted-foreground">{user.email}</span>
                    {isSelf ? (
                      <span className="mt-2 inline-flex rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-white">
                        You
                      </span>
                    ) : null}
                  </td>

                  <td className="px-5 py-5">
                    <div className="flex max-w-xs flex-wrap gap-2">
                      {user.roles.length ? (
                        user.roles.map(({ role }) => (
                          <span
                            key={role.id}
                            className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-bold ${roleBadgeClass(role.key)}`}
                          >
                            {role.name || role.key}
                            {canManageRoles && canMutateTarget ? (
                              <form action={removeUserRoleAction}>
                                <input type="hidden" name="userId" value={user.id} />
                                <input type="hidden" name="roleId" value={role.id} />
                                <button
                                  type="submit"
                                  aria-label={`Remove ${role.name} from ${user.name}`}
                                  className="rounded-full px-1 text-current hover:bg-black/5 disabled:opacity-40"
                                  disabled={isSelf && role.key === ROLE_KEYS.superAdmin}
                                  title={
                                    isSelf && role.key === ROLE_KEYS.superAdmin
                                      ? "You cannot remove your own Super Admin role."
                                      : undefined
                                  }
                                >
                                  ×
                                </button>
                              </form>
                            ) : null}
                          </span>
                        ))
                      ) : (
                        <span className="text-muted-foreground">No role</span>
                      )}
                    </div>

                    {canManageRoles && canMutateTarget && availableRoles.length ? (
                      <form action={assignUserRoleAction} className="mt-3 flex max-w-sm gap-2">
                        <input type="hidden" name="userId" value={user.id} />
                        <select
                          name="roleId"
                          className="min-h-10 flex-1 rounded-xl border bg-background px-3"
                          aria-label={`Assign role to ${user.name}`}
                        >
                          {availableRoles.map((role) => (
                            <option key={role.id} value={role.id}>
                              {role.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="submit"
                          className="rounded-xl border bg-surface-muted px-3 text-xs font-bold hover:bg-background"
                        >
                          Assign
                        </button>
                      </form>
                    ) : null}
                  </td>

                  <td className="px-5 py-5">
                    <span className="block font-semibold">{user.status}</span>
                    {canManageUsers ? (
                      <form action={changeUserStatusAction} className="mt-3 flex gap-2">
                        <input type="hidden" name="userId" value={user.id} />
                        <select
                          name="status"
                          defaultValue={user.status}
                          className="min-h-10 rounded-xl border bg-background px-3"
                          aria-label={`Status for ${user.name}`}
                          disabled={isSelf || !canMutateTarget}
                        >
                          <option value="ACTIVE">Active</option>
                          <option value="INACTIVE">Inactive</option>
                          <option value="SUSPENDED">Suspended</option>
                        </select>
                        <button
                          type="submit"
                          className="rounded-xl border bg-surface-muted px-3 text-xs font-bold hover:bg-background disabled:opacity-40"
                          disabled={isSelf || !canMutateTarget}
                        >
                          Save
                        </button>
                      </form>
                    ) : null}
                  </td>

                  <td className="px-5 py-5">
                    <span
                      className={user.emailVerified ? "font-semibold" : "text-muted-foreground"}
                    >
                      {user.emailVerified ? "Verified" : "Pending"}
                    </span>
                  </td>

                  <td className="px-5 py-5">
                    <span className="font-semibold tabular-nums">{user.sessions.length}</span>
                    <span className="ml-1 text-muted-foreground">active</span>
                  </td>

                  <td className="px-5 py-5 text-muted-foreground">
                    {!canManageUsers && !canManageRoles
                      ? "Read-only access"
                      : isSelf
                        ? "Self-protection is enabled."
                        : "Changes revoke active sessions."}
                  </td>
                </tr>
              );
            })}

            {users.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-muted-foreground">
                  No users found.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
