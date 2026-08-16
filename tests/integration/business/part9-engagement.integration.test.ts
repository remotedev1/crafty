import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  createEnquiry,
  getEnquiryDetailByTrackingToken,
  updateEnquiry,
} from "@/modules/enquiries/repository";
import { moderateReview, saveCustomerReview } from "@/modules/reviews/repository";
import {
  getSharedWishlist,
  setWishlistProduct,
  updateWishlistSharing,
} from "@/modules/wishlist/repository";
import { cleanupPart8Fixtures, createPart8Fixture } from "./part8-chaos.helpers";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;

suite("Part 9 · reviews, enquiries and wishlist", () => {
  afterAll(async () => {
    await prisma.enquiry
      .deleteMany({ where: { customerEmail: "p9@example.invalid" } })
      .catch(() => undefined);
    await cleanupPart8Fixtures();
  });

  it("creates, updates and moderates one review without duplicating the business record", async () => {
    const f = await createPart8Fixture(5);
    const input = {
      productId: f.productId,
      displayName: "P9 Customer",
      rating: 5,
      title: "Excellent",
      body: "A detailed Part 9 review body.",
      images: [],
    } as const;
    const created = await saveCustomerReview(input, {
      id: f.customerId,
      email: `p8-customer-unused@example.invalid`,
    });
    const row1 = await prisma.productReview.findUniqueOrThrow({ where: { id: created.reviewId } });
    expect(row1.status).toBe("PENDING");
    const updated = await saveCustomerReview(
      { ...input, rating: 4, version: row1.version },
      { id: f.customerId, email: "unused@example.invalid" },
    );
    expect(updated.reviewId).toBe(created.reviewId);
    const row2 = await prisma.productReview.findUniqueOrThrow({ where: { id: created.reviewId } });
    await moderateReview({
      reviewId: created.reviewId,
      status: "APPROVED",
      version: row2.version,
      actorId: f.actorId,
    });
    expect(
      await prisma.productReview.count({ where: { productId: f.productId, userId: f.customerId } }),
    ).toBe(1);
    expect(
      (await prisma.productReview.findUniqueOrThrow({ where: { id: created.reviewId } })).status,
    ).toBe("APPROVED");
    expect(
      await prisma.reviewModerationEvent.count({ where: { reviewId: created.reviewId } }),
    ).toBeGreaterThanOrEqual(3);
  });

  it("persists enquiry history and rejects a stale optimistic version", async () => {
    const f = await createPart8Fixture(5);
    const result = await createEnquiry(
      {
        type: "PRODUCT",
        productId: f.productId,
        variantId: f.variantId,
        customerName: "P9 Customer",
        customerEmail: "p9@example.invalid",
        message: "Please confirm availability.",
        quantity: 1,
        attachments: [],
      },
      { userId: f.customerId },
    );
    const detail = await getEnquiryDetailByTrackingToken(result.trackingToken);
    expect(detail?.status).toBe("NEW");
    await updateEnquiry(
      detail!.id,
      {
        status: "IN_REVIEW",
        priority: "HIGH",
        assignedToId: f.actorId,
        adminNotes: "Reviewing",
        note: "Assigned",
        version: detail!.version,
      },
      f.actorId,
    );
    await expect(
      updateEnquiry(
        detail!.id,
        { status: "CLOSED", priority: "HIGH", version: detail!.version },
        f.actorId,
      ),
    ).rejects.toThrow(/updated by another user/i);
    const stored = await prisma.enquiry.findUniqueOrThrow({ where: { id: detail!.id } });
    expect(stored.status).toBe("IN_REVIEW");
    expect(
      await prisma.enquiryEvent.count({ where: { enquiryId: detail!.id } }),
    ).toBeGreaterThanOrEqual(3);
  });

  it("makes wishlist add/remove idempotent and supports public sharing", async () => {
    const f = await createPart8Fixture(5);
    await setWishlistProduct(f.customerId, f.productId, true);
    await setWishlistProduct(f.customerId, f.productId, true);
    const wishlist = await prisma.wishlist.findUniqueOrThrow({ where: { userId: f.customerId } });
    expect(
      await prisma.wishlistItem.count({
        where: { wishlistId: wishlist.id, productId: f.productId },
      }),
    ).toBe(1);
    const shared = await updateWishlistSharing(f.customerId, true);
    expect((await getSharedWishlist(shared.shareToken!))?.products).toHaveLength(1);
    await setWishlistProduct(f.customerId, f.productId, false);
    expect(await prisma.wishlistItem.count({ where: { wishlistId: wishlist.id } })).toBe(0);
  });

  it("rejects wishlist insertion after the product is no longer publicly available", async () => {
    const f = await createPart8Fixture(5);
    await prisma.product.update({ where: { id: f.productId }, data: { status: "ARCHIVED" } });
    await expect(setWishlistProduct(f.customerId, f.productId, true)).rejects.toThrow(
      /not available/i,
    );
  });
});
