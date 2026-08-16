import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import {
  canReadOwnedResource,
  ownsResource,
  RESOURCE_POLICY_REGISTRY,
} from "@/modules/auth/authorization/resource-policy";
import { ROLE_KEYS } from "@/modules/auth/permissions";

describe("resource authorization policy", () => {
  it("enforces ownership for ordinary users", () => {
    const subject = { userId: "u1", roles: [] };
    expect(ownsResource(subject, { userId: "u1" })).toBe(true);
    expect(ownsResource(subject, { userId: "u2" })).toBe(false);
    expect(canReadOwnedResource(subject, { userId: "u2" })).toBe(false);
  });

  it("allows the canonical Super Admin override only where explicitly used", () => {
    expect(
      canReadOwnedResource(
        { userId: "admin", roles: [ROLE_KEYS.superAdmin] },
        { userId: "customer" },
      ),
    ).toBe(true);
  });

  it("classifies customer resources and public capability resources", () => {
    expect(RESOURCE_POLICY_REGISTRY["account.order.read"].strategy).toBe("OWNER");
    expect(RESOURCE_POLICY_REGISTRY["account.review.withdraw"].strategy).toBe("OWNER_IN_QUERY");
    expect(RESOURCE_POLICY_REGISTRY["account.session.revoke"].strategy).toBe("OWNER_IN_QUERY");
    expect(RESOURCE_POLICY_REGISTRY["public.enquiry.track"].strategy).toBe(
      "OPAQUE_CAPABILITY_TOKEN",
    );
    expect(RESOURCE_POLICY_REGISTRY["public.wishlist.read"].strategy).toBe(
      "OPAQUE_CAPABILITY_TOKEN_AND_PUBLIC_FLAG",
    );
  });

  it("scopes customer order detail in the repository before hydration", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/modules/commerce/repository.ts"),
      "utf8",
    );
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/app/account/orders/[id]/page.tsx"),
      "utf8",
    );

    expect(source).toContain('AND "userId" = ${userId}');
    expect(source).toContain("getCustomerOrderDetail");
    expect(page).toContain("getCustomerOrderDetail(access.user.id, id)");
    expect(page).not.toContain("order.userId !== access.user.id");
  });

  it("keeps review withdrawal owner-scoped inside the mutation query", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/modules/reviews/repository.ts"),
      "utf8",
    );
    expect(source).toContain('WHERE "id" = ${reviewId} AND "userId" = ${userId}');
    expect(source).toContain('UPDATE "product_review"');
    expect(source).toContain('AND "userId" = ${userId} AND "version" = ${version}');
  });

  it("keeps session revocation scoped to the authenticated owner", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/app/account/security/sessions/actions.ts"),
      "utf8",
    );
    expect(source).toContain("id: sessionId");
    expect(source).toContain("userId: access.user.id");
    expect(source).toContain("expiresAt: { gt: new Date() }");
  });

  it("keeps wishlists owner-scoped and shared wishlists capability + public scoped", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/modules/wishlist/repository.ts"),
      "utf8",
    );
    expect(source).toContain('WHERE "userId" = ${userId}');
    expect(source).toContain('WHERE "shareToken" = ${normalized} AND "isPublic" = true');
  });

  it("keeps customer enquiries owner-scoped and tracking access token-scoped", () => {
    const source = fs.readFileSync(
      path.join(process.cwd(), "src/modules/enquiries/repository.ts"),
      "utf8",
    );
    expect(source).toContain('WHERE e."userId" = ${userId}');
    expect(source).toContain('WHERE e."trackingToken" = ${token}');
  });
});
