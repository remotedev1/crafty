import { ROLE_KEYS } from "@/modules/auth/permissions";

export type UserGovernanceActor = Readonly<{
  id: string;
  roles: readonly string[];
}>;

export type UserGovernanceTarget = Readonly<{
  id: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  roles: readonly string[];
}>;

export class UserGovernanceError extends Error {
  constructor(
    message: string,
    readonly code:
      | "PROTECTED_SUPER_ADMIN"
      | "SELF_STATUS_CHANGE"
      | "SELF_SUPER_ADMIN_REMOVAL"
      | "LAST_ACTIVE_SUPER_ADMIN",
  ) {
    super(message);
    this.name = "UserGovernanceError";
  }
}

export function isSuperAdminRole(roleKey: string) {
  return roleKey === ROLE_KEYS.superAdmin;
}

export function isSuperAdminSubject(subject: Pick<UserGovernanceActor, "roles">) {
  return subject.roles.includes(ROLE_KEYS.superAdmin);
}

export function assertCanManageTarget(
  actor: UserGovernanceActor,
  target: UserGovernanceTarget,
) {
  if (target.roles.includes(ROLE_KEYS.superAdmin) && !isSuperAdminSubject(actor)) {
    throw new UserGovernanceError(
      "Only a Super Admin may manage another Super Admin account.",
      "PROTECTED_SUPER_ADMIN",
    );
  }
}

export function assertCanChangeStatus(
  actor: UserGovernanceActor,
  target: UserGovernanceTarget,
  nextStatus: UserGovernanceTarget["status"],
) {
  assertCanManageTarget(actor, target);

  if (actor.id === target.id && nextStatus !== "ACTIVE") {
    throw new UserGovernanceError(
      "You cannot deactivate or suspend your own signed-in account.",
      "SELF_STATUS_CHANGE",
    );
  }
}

export function assertCanMutateRole(
  actor: UserGovernanceActor,
  target: UserGovernanceTarget,
  roleKey: string,
  operation: "assign" | "remove",
) {
  assertCanManageTarget(actor, target);

  if (isSuperAdminRole(roleKey) && !isSuperAdminSubject(actor)) {
    throw new UserGovernanceError(
      "Only a Super Admin may assign or remove the Super Admin role.",
      "PROTECTED_SUPER_ADMIN",
    );
  }

  if (
    operation === "remove" &&
    roleKey === ROLE_KEYS.superAdmin &&
    actor.id === target.id
  ) {
    throw new UserGovernanceError(
      "You cannot remove your own Super Admin role.",
      "SELF_SUPER_ADMIN_REMOVAL",
    );
  }
}

export function assertActiveSuperAdminWillRemain(remainingActiveSuperAdmins: number) {
  if (remainingActiveSuperAdmins < 1) {
    throw new UserGovernanceError(
      "At least one active Super Admin must remain.",
      "LAST_ACTIVE_SUPER_ADMIN",
    );
  }
}
