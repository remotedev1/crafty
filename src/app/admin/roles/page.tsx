import { prisma } from "@/lib/db";
import { hasPermission, requirePermission } from "@/modules/auth/access";
import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";
import { inspectPermissionCatalogue } from "@/modules/auth/role-management-service";

import { replaceRolePermissionsAction } from "./actions";

type RolesPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

const SUCCESS_MESSAGES: Record<string, string> = {
  "permissions-updated": "Role permissions updated. Sessions for affected users were revoked.",
};

const ERROR_MESSAGES: Record<string, string> = {
  protected_super_admin_role:
    "The Super Admin role is protected and its permissions cannot be changed.",
  protected_system_role: "Only a Super Admin may modify a system role.",
  invalid_permission:
    "The request contained a permission that is not in Crafty's canonical catalogue.",
  "permissions-not-seeded":
    "One or more canonical permissions are missing from the database. Run the authorization seed before editing roles.",
  "role-not-found": "The selected role no longer exists.",
  "operation-failed": "The role-permission update could not be completed.",
};

function permissionGroup(key: string) {
  return key.split(".")[0] || "other";
}

export default async function RolesPage({ searchParams }: RolesPageProps) {
  const access = await requirePermission(PERMISSIONS.rolesRead, "/admin/roles");
  const params = (await searchParams) ?? {};
  const operation = typeof params.operation === "string" ? params.operation : null;
  const canManageRoles = hasPermission(access, PERMISSIONS.rolesManage);
  const isSuperAdmin = access.user.roles.includes(ROLE_KEYS.superAdmin);

  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      orderBy: [{ isSystem: "desc" }, { name: "asc" }],
      select: {
        id: true,
        key: true,
        name: true,
        description: true,
        isSystem: true,
        users: { select: { userId: true } },
        permissions: {
          select: {
            permission: {
              select: { id: true, key: true, name: true, description: true },
            },
          },
        },
      },
    }),
    prisma.permission.findMany({
      orderBy: { key: "asc" },
      select: { id: true, key: true, name: true, description: true },
    }),
  ]);

  const integrity = inspectPermissionCatalogue(permissions.map((permission) => permission.key));
  const canonicalPermissionKeys = new Set<string>(Object.values(PERMISSIONS));
  const canonicalPermissions = permissions.filter((permission) =>
    canonicalPermissionKeys.has(permission.key),
  );

  const groupedPermissions = canonicalPermissions.reduce<
    Record<string, typeof canonicalPermissions>
  >((groups, permission) => {
    const group = permissionGroup(permission.key);
    (groups[group] ??= []).push(permission);
    return groups;
  }, {});

  const successMessage = operation ? SUCCESS_MESSAGES[operation] : null;
  const errorMessage = operation ? ERROR_MESSAGES[operation] : null;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">
            Authorization
          </p>
          <h1 className="mt-2 text-3xl font-semibold">Roles & permissions</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Review Crafty&apos;s canonical permission catalogue and the access granted to each role.
            Effective permission changes revoke sessions for users assigned to that role.
          </p>
        </div>
        <div className="rounded-2xl border bg-surface-muted px-4 py-3 text-sm">
          <span className="font-bold">{roles.length}</span>{" "}
          <span className="text-muted-foreground">roles</span>
          <span className="mx-2 text-muted-foreground">·</span>
          <span className="font-bold">{Object.values(PERMISSIONS).length}</span>{" "}
          <span className="text-muted-foreground">canonical permissions</span>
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

      {integrity.missingInDatabase.length > 0 || integrity.unknownInDatabase.length > 0 ? (
        <section
          className="rounded-3xl border border-amber-300 bg-amber-50 p-5 text-amber-950"
          data-testid="permission-catalogue-warning"
        >
          <h2 className="font-semibold">Permission catalogue drift detected</h2>
          {integrity.missingInDatabase.length > 0 ? (
            <p className="mt-2 text-sm">
              Missing from database: {integrity.missingInDatabase.join(", ")}
            </p>
          ) : null}
          {integrity.unknownInDatabase.length > 0 ? (
            <p className="mt-2 text-sm">
              Unknown database keys: {integrity.unknownInDatabase.join(", ")}
            </p>
          ) : null}
          <p className="mt-3 text-sm">
            Role editing remains limited to canonical permissions. Repair the seed/catalogue before
            relying on drifted entries.
          </p>
        </section>
      ) : (
        <section
          className="rounded-3xl border bg-surface p-5"
          data-testid="permission-catalogue-ok"
        >
          <h2 className="font-semibold">Permission catalogue integrity</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Database permission keys match Crafty&apos;s canonical permission catalogue.
          </p>
        </section>
      )}

      <section className="grid gap-5 xl:grid-cols-2" aria-label="Role catalogue">
        {roles.map((role) => {
          const assigned = new Set(role.permissions.map(({ permission }) => permission.key));
          const protectedSuperAdmin = role.key === ROLE_KEYS.superAdmin;
          const editable =
            canManageRoles && !protectedSuperAdmin && (!role.isSystem || isSuperAdmin);

          return (
            <article
              key={role.id}
              className="rounded-3xl border bg-surface p-5 sm:p-6"
              data-testid="role-card"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-semibold">{role.name}</h2>
                    {role.isSystem ? (
                      <span className="rounded-full border bg-surface-muted px-2.5 py-1 text-xs font-bold">
                        System role
                      </span>
                    ) : null}
                    {protectedSuperAdmin ? (
                      <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-900">
                        Protected
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">{role.key}</p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {role.description || "No description provided."}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <div>
                    <strong>{role.users.length}</strong> users
                  </div>
                  <div className="mt-1 text-muted-foreground">{assigned.size} permissions</div>
                </div>
              </div>

              {protectedSuperAdmin ? (
                <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
                  Super Admin is intentionally immutable and continues to receive the canonical full
                  permission set through the authorization model.
                </div>
              ) : null}

              <form action={replaceRolePermissionsAction} className="mt-6">
                <input type="hidden" name="roleId" value={role.id} />

                <div className="space-y-5">
                  {Object.entries(groupedPermissions).map(([group, groupPermissions]) => (
                    <fieldset key={group}>
                      <legend className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">
                        {group}
                      </legend>
                      <div className="mt-2 grid gap-2 sm:grid-cols-2">
                        {groupPermissions.map((permission) => (
                          <label
                            key={permission.id}
                            className="flex items-start gap-3 rounded-xl border bg-background p-3"
                          >
                            <input
                              type="checkbox"
                              name="permission"
                              value={permission.key}
                              defaultChecked={assigned.has(permission.key)}
                              disabled={!editable}
                              className="mt-1"
                            />
                            <span>
                              <span className="block text-sm font-semibold">{permission.name}</span>
                              <span className="mt-1 block font-mono text-[11px] text-muted-foreground">
                                {permission.key}
                              </span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  ))}
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
                  <p className="text-xs text-muted-foreground">
                    {editable
                      ? "Saving replaces this role's permission set and signs affected users out."
                      : protectedSuperAdmin
                        ? "Protected role: permission changes are disabled."
                        : role.isSystem
                          ? "Only a Super Admin may modify this system role."
                          : "You have read-only role access."}
                  </p>
                  {editable ? (
                    <button
                      type="submit"
                      className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 text-sm font-bold text-white hover:opacity-90"
                    >
                      Save permissions
                    </button>
                  ) : null}
                </div>
              </form>
            </article>
          );
        })}
      </section>
    </div>
  );
}
