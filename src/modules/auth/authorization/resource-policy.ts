import { ROLE_KEYS } from "@/modules/auth/permissions";
export type ResourceSubject = Readonly<{ userId: string; roles?: readonly string[] | null }>;
export type OwnedResource = Readonly<{ userId: string | null }>;
export const RESOURCE_POLICY_REGISTRY = {
  "account.order.read": { strategy: "OWNER" },
  "account.review.update": { strategy: "OWNER_IN_QUERY" },
  "account.review.withdraw": { strategy: "OWNER_IN_QUERY" },
  "account.wishlist.read": { strategy: "OWNER_IN_QUERY" },
  "account.wishlist.update": { strategy: "OWNER_IN_QUERY" },
  "account.session.revoke": { strategy: "OWNER_IN_QUERY" },
  "account.enquiries.list": { strategy: "OWNER_IN_QUERY" },
  "public.enquiry.track": { strategy: "OPAQUE_CAPABILITY_TOKEN" },
  "public.wishlist.read": { strategy: "OPAQUE_CAPABILITY_TOKEN_AND_PUBLIC_FLAG" },
  "admin.resource.manage": { strategy: "PERMISSION_SCOPE" },
} as const;
export function ownsResource(subject: ResourceSubject, resource: OwnedResource): boolean {
  return Boolean(resource.userId) && resource.userId === subject.userId;
}
export function canReadOwnedResource(subject: ResourceSubject, resource: OwnedResource): boolean {
  if (subject.roles?.includes(ROLE_KEYS.superAdmin)) return true;
  return ownsResource(subject, resource);
}
export function isValidOpaqueCapabilityToken(token: string, maxLength = 128): boolean {
  const normalized = token.trim();
  if (!normalized || normalized.length > maxLength) return false;
  return /^[A-Za-z0-9_-]+$/.test(normalized);
}
