import { PERMISSIONS, ROLE_KEYS } from "@/modules/auth/permissions";

export type AccountOverviewSubject = Readonly<{
  name: string;
  emailVerified: boolean;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  roles: readonly string[];
  permissions: readonly string[];
}>;

export const ACCOUNT_DESTINATIONS = [
  {
    href: "/account/orders",
    title: "Orders",
    description: "Track payment, preparation, shipping, and delivery progress.",
    action: "View orders",
  },
  {
    href: "/wishlist",
    title: "Wishlist",
    description: "Return to saved jewellery and share your private wishlist when you are ready.",
    action: "Open wishlist",
  },
  {
    href: "/account/requests",
    title: "Requests",
    description: "Follow product enquiries and custom jewellery briefs submitted while signed in.",
    action: "View requests",
  },
  {
    href: "/account/reviews",
    title: "Reviews",
    description: "Review moderation status, feedback, and pieces that may need an update.",
    action: "View reviews",
  },
] as const;

export function getAccountFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "there";
}

export function getAccountInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "C";
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function canAccessAdmin(subject: Pick<AccountOverviewSubject, "roles" | "permissions">) {
  return (
    subject.roles.includes(ROLE_KEYS.superAdmin) ||
    subject.permissions.includes(PERMISSIONS.adminAccess)
  );
}

export function getEmailVerificationLabel(emailVerified: boolean) {
  return emailVerified ? "Email verified" : "Email verification pending";
}
