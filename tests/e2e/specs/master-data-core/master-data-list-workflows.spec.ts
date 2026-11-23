import { randomUUID } from "node:crypto";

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

const modules = [
  {
    kind: "material",
    route: "/admin/materials",
    table: "material",
    label: "Material",
  },
  {
    kind: "color",
    route: "/admin/colors",
    table: "color",
    label: "Colour",
  },
  {
    kind: "tag",
    route: "/admin/tags",
    table: "tag",
    label: "Tag",
  },
] as const;

type MasterDataKind = (typeof modules)[number]["kind"];
type FixtureStatus = "ACTIVE" | "HIDDEN";
type FixtureData = Readonly<{
  name: string;
  slug: string;
  description: string;
  status: FixtureStatus;
  sortOrder: number;
}>;

async function maximumSortOrder(kind: MasterDataKind): Promise<number> {
  const maximum =
    kind === "material"
      ? await prisma.material.aggregate({ _max: { sortOrder: true } })
      : kind === "color"
        ? await prisma.color.aggregate({ _max: { sortOrder: true } })
        : await prisma.tag.aggregate({ _max: { sortOrder: true } });
  return maximum._max.sortOrder ?? 0;
}

function createFixture(kind: MasterDataKind, data: FixtureData) {
  if (kind === "material") return prisma.material.create({ data });
  if (kind === "color") return prisma.color.create({ data: { ...data, hexCode: "#112233" } });
  return prisma.tag.create({ data: { ...data, displayColor: "#334455" } });
}

function findFixture(kind: MasterDataKind, id: string) {
  if (kind === "material") return prisma.material.findUniqueOrThrow({ where: { id } });
  if (kind === "color") return prisma.color.findUniqueOrThrow({ where: { id } });
  return prisma.tag.findUniqueOrThrow({ where: { id } });
}

function deleteFixtures(kind: MasterDataKind, ids: string[]) {
  if (kind === "material") return prisma.material.deleteMany({ where: { id: { in: ids } } });
  if (kind === "color") return prisma.color.deleteMany({ where: { id: { in: ids } } });
  return prisma.tag.deleteMany({ where: { id: { in: ids } } });
}

test.describe("materials, colours and tags list workflows", () => {
  for (const catalogKind of modules) {
    test(`${catalogKind.label} search, archive, restore and reorder`, async ({ page }) => {
      // This is intentionally a compound browser + real-DB workflow:
      // sign-in, filtering, archive, restore, reorder and DB verification.
      // Playwright's 30s default is too tight on remote PostgreSQL/CI.
      test.setTimeout(90_000);

      const suffix = randomUUID().slice(0, 8).toLowerCase();
      const prefix = `E2E-${catalogKind.kind.toUpperCase()}-${suffix}`;
      const firstOrder = (await maximumSortOrder(catalogKind.kind)) + 100;
      const secondOrder = firstOrder + 1;
      const first = await createFixture(catalogKind.kind, {
        name: `${prefix} First`,
        slug: `${catalogKind.kind}-${suffix}-first`,
        description: "workflow searchable fixture",
        status: "ACTIVE",
        sortOrder: firstOrder,
      });
      const second = await createFixture(catalogKind.kind, {
        name: `${prefix} Second`,
        slug: `${catalogKind.kind}-${suffix}-second`,
        description: "workflow searchable fixture",
        status: "HIDDEN",
        sortOrder: secondOrder,
      });

      try {
        await signIn(page, catalogKind.route);

        const filters = page.locator("form").filter({
          has: page.getByPlaceholder("Name, slug, description…"),
        });
        await filters.getByPlaceholder("Name, slug, description…").fill(prefix);
        await filters.locator('select[name="status"]').selectOption("ACTIVE");
        await filters.getByRole("button", { name: "Apply", exact: true }).click();

        await expect(page.getByRole("heading", { name: first.name, exact: true })).toBeVisible();
        await expect(page.getByRole("heading", { name: second.name, exact: true })).toHaveCount(0);

        const firstCard = page.locator("article").filter({ hasText: first.name }).first();
        await firstCard.getByText("Archive", { exact: true }).click();
        await firstCard.getByRole("button", { name: "Confirm archive", exact: true }).click();

        await expect(page).toHaveURL(/operation=archived/, { timeout: 30_000 });

        const archived = await findFixture(catalogKind.kind, first.id);
        expect(archived.status).toBe("ARCHIVED");
        expect(archived.deletedAt).not.toBeNull();

        await page.goto(`${catalogKind.route}?q=${encodeURIComponent(first.name)}&archived=1`);

        const archivedCard = page.locator("article").filter({ hasText: first.name }).first();
        await archivedCard.getByRole("button", { name: "Restore", exact: true }).click();

        await expect(page).toHaveURL(/operation=restored/, { timeout: 30_000 });

        const restored = await findFixture(catalogKind.kind, first.id);
        expect(restored.status).toBe("ACTIVE");
        expect(restored.deletedAt).toBeNull();

        await page.goto(`${catalogKind.route}?q=${encodeURIComponent(prefix)}`);

        const restoredCard = page.locator("article").filter({ hasText: first.name }).first();
        await restoredCard
          .getByRole("button", { name: `Move ${first.name} down`, exact: true })
          .click();

        await expect(page).toHaveURL(/operation=reordered/, { timeout: 30_000 });

        const [afterFirst, afterSecond] = await Promise.all([
          findFixture(catalogKind.kind, first.id),
          findFixture(catalogKind.kind, second.id),
        ]);

        expect(afterFirst.sortOrder).toBe(secondOrder);
        expect(afterSecond.sortOrder).toBe(firstOrder);
      } finally {
        if (catalogKind.kind === "material") {
          await prisma.productMaterial.deleteMany({
            where: { materialId: { in: [first.id, second.id] } },
          });
          await prisma.productVariant.updateMany({
            where: { materialId: { in: [first.id, second.id] } },
            data: { materialId: null },
          });
        }
        if (catalogKind.kind === "color") {
          await prisma.productColor.deleteMany({
            where: { colorId: { in: [first.id, second.id] } },
          });
          await prisma.productVariant.updateMany({
            where: { colorId: { in: [first.id, second.id] } },
            data: { colorId: null },
          });
        }
        if (catalogKind.kind === "tag") {
          await prisma.productTag.deleteMany({
            where: { tagId: { in: [first.id, second.id] } },
          });
        }

        await prisma.auditLog.deleteMany({
          where: {
            entity: catalogKind.kind,
            entityId: { in: [first.id, second.id] },
          },
        });

        await deleteFixtures(catalogKind.kind, [first.id, second.id]);
      }
    });
  }
});
