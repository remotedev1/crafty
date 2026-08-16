import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import {
  getBusinessSettings,
  getMaintenanceSettings,
  saveBusinessSettings,
  saveMaintenanceSettings,
} from "@/modules/settings/repository";
import {
  createSeoRedirect,
  getSeoSettings,
  recordSeoRedirectHit,
  resolveSeoRedirect,
  saveSeoSettings,
} from "@/modules/seo/repository";

const suite = process.env.RUN_DB_INTEGRATION_TESTS === "true" ? describe : describe.skip;
const users: string[] = [];
const redirects: string[] = [];
async function actor() {
  const s = randomUUID();
  const u = await prisma.user.create({
    data: {
      name: `P9 Settings ${s}`,
      email: `p9-settings-${s}@example.invalid`,
      emailVerified: true,
    },
    select: { id: true },
  });
  users.push(u.id);
  return u.id;
}

suite("Part 9 · settings and SEO", () => {
  afterAll(async () => {
    if (redirects.length)
      await prisma.seoRedirect
        .deleteMany({ where: { sourcePath: { in: redirects } } })
        .catch(() => undefined);
    if (users.length) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: users } } }).catch(() => undefined);
      await prisma.user.deleteMany({ where: { id: { in: users } } }).catch(() => undefined);
    }
  });

  it("uses optimistic versioning for business settings", async () => {
    const userId = await actor();
    const current = await getBusinessSettings();
    const input = {
      ...current,
      brandName: `Crafty P9 ${randomUUID().slice(0, 8)}`,
      version: current.version,
    };
    await saveBusinessSettings(input, userId);
    await expect(saveBusinessSettings({ ...input, brandName: "Stale" }, userId)).rejects.toThrow(
      /another session/i,
    );
    expect((await getBusinessSettings()).version).toBe(current.version + 1);
  });

  it("allows exactly one winner when two maintenance updates use the same version", async () => {
    const userId = await actor();
    const current = await getMaintenanceSettings();
    const base = {
      maintenanceEnabled: false,
      publicCatalogEnabled: true,
      title: "P9",
      message: "Part 9",
      startsAt: null,
      endsAt: null,
      showContactDetails: true,
      allowIndexing: false,
      version: current.version,
    };
    const results = await Promise.allSettled([
      saveMaintenanceSettings({ ...base, title: "A" }, userId),
      saveMaintenanceSettings({ ...base, title: "B" }, userId),
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
  });

  it("uses optimistic versioning for SEO site settings", async () => {
    const userId = await actor();
    const current = await getSeoSettings();
    const next = {
      ...current,
      organizationName: `P9 SEO ${randomUUID().slice(0, 8)}`,
      version: current.version,
    };
    await saveSeoSettings(next, userId);
    await expect(
      saveSeoSettings({ ...next, organizationName: "Stale SEO" }, userId),
    ).rejects.toThrow(/another session/i);
  });

  it("persists, resolves and counts an active SEO redirect", async () => {
    const userId = await actor();
    const source = `/p9-old-${randomUUID()}`;
    redirects.push(source);
    await createSeoRedirect(
      {
        sourcePath: source,
        destinationPath: "/products",
        statusCode: 308,
        preserveQuery: true,
        isActive: true,
        notes: "Part 9",
      },
      userId,
    );
    const found = await resolveSeoRedirect(source);
    expect(found?.sourcePath).toBe(source);
    await recordSeoRedirectHit(found!.id);
    expect(
      (await prisma.seoRedirect.findUniqueOrThrow({ where: { id: found!.id } })).hitCount,
    ).toBe(1);
  });
});
