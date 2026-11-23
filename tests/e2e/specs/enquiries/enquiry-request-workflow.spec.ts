import { expect, test, type Page } from "@playwright/test";

import { prisma } from "@/lib/db";

const adminEmail = process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo";
const adminPassword = process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!";

async function signIn(page: Page, callbackUrl: string) {
  await page.goto(`/sign-in?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  await page.getByLabel("Email address").fill(adminEmail);
  await page.getByLabel("Password").fill(adminPassword);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();

  await expect
    .poll(
      () => {
        const url = new URL(page.url());
        return `${url.pathname}${url.search}`;
      },
      { timeout: 20_000 },
    )
    .toBe(callbackUrl);
}

test.describe("enquiry and request tracking workflow", () => {
  test("validates the public form, lets an admin triage it, and keeps notes private", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    let referenceNo: string | undefined;

    try {
      await page.goto("/enquiries/new");
      await page.locator('input[name="type"][value="CUSTOMIZATION"]').check({ force: true });

      await page.getByLabel("Name").fill("E2E Enquiry Customer");
      await page
        .getByLabel(/Tell us what you need/)
        .fill("Please create a custom necklace for a family celebration.");
      await page.getByLabel(/I consent to Crafty using these details/).check();

      await expect(page.getByLabel("Preferred colour")).toBeVisible();
      await page.getByLabel("Preferred colour").fill("Deep blue");
      await page.getByLabel("Preferred material").fill("Sterling silver");
      await page.getByLabel("Size / measurements").fill("45 cm chain");
      await page.getByLabel("Engraving or personalisation").fill("With love");
      await page.getByLabel("Minimum budget (₹)").fill("2500");
      await page.getByLabel("Maximum budget (₹)").fill("5000");

      await page.waitForTimeout(1_600);
      await page.getByRole("button", { name: "Send request", exact: true }).click();
      await expect(page.getByRole("alert")).toContainText(
        "Email is required for email contact.",
      );

      await page.getByLabel("Email").fill("e2e-enquiry@example.test");
      await page.getByRole("button", { name: "Send request", exact: true }).click();
      await expect(page).toHaveURL(/\/enquiries\/submitted\?reference=[^&]+&token=[a-f0-9]{32}$/i, {
        timeout: 30_000,
      });

      const submittedUrl = new URL(page.url());
      const submittedReference = submittedUrl.searchParams.get("reference");
      const trackingToken = submittedUrl.searchParams.get("token");
      if (!submittedReference || !trackingToken) {
        throw new Error("The submission did not include its reference and tracking token.");
      }
      referenceNo = submittedReference;
      expect(trackingToken).toMatch(/^[a-f0-9]{32}$/i);
      await expect(page.getByRole("link", { name: "Track request" })).toHaveAttribute(
        "href",
        `/requests/${trackingToken}`,
      );

      const enquiry = await prisma.enquiry.findUniqueOrThrow({
        where: { referenceNo },
      });
      expect(enquiry.type).toBe("CUSTOMIZATION");
      expect(enquiry.status).toBe("NEW");
      expect(enquiry.customerEmail).toBe("e2e-enquiry@example.test");
      expect(enquiry.preferredColor).toBe("Deep blue");
      expect(enquiry.preferredMaterial).toBe("Sterling silver");
      expect(enquiry.preferredSize).toBe("45 cm chain");
      expect(enquiry.engravingText).toBe("With love");
      expect(enquiry.budgetMinPaise).toBe(250_000);
      expect(enquiry.budgetMaxPaise).toBe(500_000);

      await signIn(page, `/admin/enquiries?q=${encodeURIComponent(referenceNo)}`);
      await expect(page.getByText(referenceNo, { exact: true })).toBeVisible();
      await page.getByRole("link", { name: "Review request", exact: true }).click();

      const internalNote = `Internal-only E2E note ${referenceNo}`;
      const activityNote = `Reviewed E2E request ${referenceNo}`;
      await page.getByLabel("Status", { exact: true }).selectOption("IN_REVIEW");
      await page.getByLabel("Priority", { exact: true }).selectOption("HIGH");
      await page.getByLabel("Internal notes").fill(internalNote);
      await page.getByLabel("Activity note").fill(activityNote);
      await page.getByRole("button", { name: "Save changes", exact: true }).click();

      await expect(page).toHaveURL(
        new RegExp(`/admin/enquiries/${enquiry.id}\\?operation=saved$`),
        { timeout: 30_000 },
      );
      await expect(page.getByText("Enquiry updated and history recorded.")).toBeVisible();

      const updated = await prisma.enquiry.findUniqueOrThrow({
        where: { id: enquiry.id },
        include: { events: true },
      });
      expect(updated.status).toBe("IN_REVIEW");
      expect(updated.priority).toBe("HIGH");
      expect(updated.adminNotes).toBe(internalNote);
      expect(updated.events.some((event) => event.note === activityNote)).toBe(true);

      await page.goto(`/requests/${trackingToken}`);
      await expect(page.getByRole("heading", { name: referenceNo, exact: true })).toBeVisible();
      await expect(
        page.getByText("We are reviewing the details and reference images.", { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(internalNote, { exact: false })).toHaveCount(0);

      const invalidTokenResponse = await page.goto("/requests/not-a-valid-token");
      expect(invalidTokenResponse?.status()).toBe(404);
    } finally {
      if (referenceNo) {
        await prisma.enquiry.deleteMany({ where: { referenceNo } });
      }
    }
  });
});
