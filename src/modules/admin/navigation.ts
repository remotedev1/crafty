import { adminNavigation, type AdminNavigationGroup } from "@/config/admin-navigation";
import type { CurrentAccess } from "@/modules/auth/access";
import { ROLE_KEYS } from "@/modules/auth/permissions";

export function getVisibleAdminNavigation(access: CurrentAccess): readonly AdminNavigationGroup[] {
  const isSuperAdmin = access.user.roles.includes(ROLE_KEYS.superAdmin);

  return adminNavigation
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          !item.permission || isSuperAdmin || access.user.permissions.includes(item.permission),
      ),
    }))
    .filter((group) => group.items.length > 0);
}
