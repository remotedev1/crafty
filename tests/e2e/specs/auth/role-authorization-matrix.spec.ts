import { expect, test, type Page } from "@playwright/test";

type RoleCase = {
  label: string;
  email: string;
  password: string;
  allowed: string[];
  denied: string[];
  api: {
    admin: boolean;
    importsRead: boolean;
    productsManage: boolean;
  };
};

const roleCases: RoleCase[] = [
  {
    label: "Super Admin",
    email: process.env.E2E_SUPER_ADMIN_EMAIL ?? "superadmin@crafty.demo",
    password: process.env.E2E_SUPER_ADMIN_PASSWORD ?? "CraftyDemo123!",
    allowed: [
      "/admin/users",
      "/admin/roles",
      "/admin/inventory",
      "/admin/categories",
      "/admin/collections",
      "/admin/brands",
      "/admin/colors",
      "/admin/labels",
      "/admin/materials",
      "/admin/tags",
      "/admin/products",
    ],
    denied: [],
    api: { admin: true, importsRead: true, productsManage: true },
  },
  {
    label: "Admin",
    email: process.env.E2E_ADMIN_EMAIL ?? "admin@crafty.demo",
    password: process.env.E2E_ADMIN_PASSWORD ?? "CraftyDemo123!",
    allowed: [
      "/admin/users",
      "/admin/roles",
      "/admin/settings/maintenance",
      "/admin/categories",
      "/admin/collections",
      "/admin/brands",
      "/admin/colors",
      "/admin/labels",
      "/admin/materials",
      "/admin/tags",
      "/admin/products",
      "/admin/categories/new",
      "/admin/collections/new",
      "/admin/brands/new",
      "/admin/colors/new",
      "/admin/labels/new",
      "/admin/materials/new",
      "/admin/tags/new",
      "/admin/products/new",
    ],
    denied: [],
    api: { admin: true, importsRead: true, productsManage: true },
  },
  {
    label: "Inventory Manager",
    email: process.env.E2E_INVENTORY_EMAIL ?? "inventory@crafty.demo",
    password: process.env.E2E_INVENTORY_PASSWORD ?? "CraftyDemo123!",
    allowed: [
      "/admin/inventory",
      "/admin/orders",
      "/admin/categories",
      "/admin/collections",
      "/admin/brands",
      "/admin/colors",
      "/admin/labels",
      "/admin/materials",
      "/admin/tags",
      "/admin/products",
    ],
    denied: [
      "/admin/products/new",
      "/admin/categories/new",
      "/admin/collections/new",
      "/admin/brands/new",
      "/admin/colors/new",
      "/admin/labels/new",
      "/admin/materials/new",
      "/admin/tags/new",
      "/admin/users",
      "/admin/roles",
      "/admin/enquiries",
    ],
    api: { admin: true, importsRead: false, productsManage: false },
  },
  {
    label: "Content Manager",
    email: process.env.E2E_CONTENT_EMAIL ?? "content@crafty.demo",
    password: process.env.E2E_CONTENT_PASSWORD ?? "CraftyDemo123!",
    allowed: [
      "/admin/products",
      "/admin/products/new",
      "/admin/categories",
      "/admin/collections",
      "/admin/brands",
      "/admin/colors",
      "/admin/labels",
      "/admin/materials",
      "/admin/tags",
      "/admin/categories/new",
      "/admin/collections/new",
      "/admin/brands/new",
      "/admin/colors/new",
      "/admin/labels/new",
      "/admin/materials/new",
      "/admin/tags/new",
      "/admin/enquiries",
      "/admin/reviews",
    ],
    denied: ["/admin/inventory", "/admin/orders", "/admin/users"],
    api: { admin: true, importsRead: true, productsManage: true },
  },
  {
    label: "Customer",
    email: process.env.E2E_CUSTOMER_EMAIL ?? "customer@crafty.demo",
    password: process.env.E2E_CUSTOMER_PASSWORD ?? "CraftyDemo123!",
    allowed: ["/account"],
    denied: [
      "/admin",
      "/admin/categories",
      "/admin/collections",
      "/admin/brands",
      "/admin/colors",
      "/admin/labels",
      "/admin/materials",
      "/admin/tags",
      "/admin/products",
    ],
    api: { admin: false, importsRead: false, productsManage: false },
  },
];

async function signIn(page: Page, role: RoleCase, callbackUrl: string) {
  const origin = process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000";
  const response = await page
    .context()
    .request.post(new URL("/api/auth/sign-in/email", origin).toString(), {
      data: {
        email: role.email,
        password: role.password,
        rememberMe: true,
        callbackURL: callbackUrl,
      },
      headers: { origin },
    });
  expect(response.status()).toBe(200);
  expect(await response.json()).toHaveProperty("user");

  await page.goto(callbackUrl, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await expect(page).toHaveURL(new RegExp(`${callbackUrl.replaceAll("/", "\\/")}(?:\\?|$)`), {
    timeout: 60_000,
  });
}

for (const role of roleCases) {
  test(`${role.label} has only its assigned page access`, async ({ page }) => {
    test.setTimeout(120_000);
    const firstAllowedRoute = role.allowed[0];
    if (!firstAllowedRoute) throw new Error(`${role.label} has no allowed test route`);
    await signIn(page, role, firstAllowedRoute);

    for (const route of role.allowed.slice(1)) {
      await page.goto(route, { waitUntil: "domcontentloaded", timeout: 60_000 });
      await expect(page).toHaveURL(new RegExp(`${route.replaceAll("/", "\\/")}(?:\\?|$)`));
    }

    for (const route of role.denied) {
      await page.goto(route, { waitUntil: "domcontentloaded", timeout: 60_000 });
      await expect(page).toHaveURL(/\/forbidden(?:\?|$)/, {
        timeout: 15_000,
      });
    }

    const origin = new URL(page.url()).origin;
    const api = page.context().request;
    const adminSessionResponse = await api.get(new URL("/api/admin/session", origin).toString());
    expect(adminSessionResponse.status()).toBe(role.api.admin ? 200 : 403);

    const bulkProductsResponse = await api.post(
      new URL("/api/admin/products/bulk", origin).toString(),
      { data: {}, headers: { origin } },
    );
    expect(bulkProductsResponse.status()).toBe(role.api.productsManage ? 400 : 403);

    const canReadImports = ["Super Admin", "Admin", "Content Manager"].includes(role.label);
    const canManageMedia = ["Super Admin", "Admin", "Content Manager"].includes(role.label);
    const canReadReports = role.label !== "Customer";
    const canManageOrders = ["Super Admin", "Admin", "Inventory Manager"].includes(role.label);
    const canAuthorizeImageUploads = ["Super Admin", "Admin", "Content Manager"].includes(
      role.label,
    );

    const importErrorsResponse = await api.get(
      new URL("/api/admin/imports/not-a-real-import/errors", origin).toString(),
      { maxRedirects: 0 },
    );
    expect(importErrorsResponse.status()).toBe(canReadImports ? 404 : 403);

    const importPreviewResponse = await api.post(
      new URL("/api/admin/imports/preview", origin).toString(),
      { form: {}, headers: { origin }, maxRedirects: 0 },
    );
    expect(importPreviewResponse.status()).toBe(canReadImports ? 400 : 403);

    const importTemplateResponse = await api.get(
      new URL("/api/admin/imports/template", origin).toString(),
      { maxRedirects: 0 },
    );
    expect(importTemplateResponse.status()).toBe(canReadImports ? 200 : 403);

    if (role.label === "Customer") {
      const mediaResponse = await api.get(new URL("/api/admin/media", origin).toString(), {
        maxRedirects: 0,
      });
      expect(mediaResponse.status()).toBe(403);
    }

    const mediaCreateResponse = await api.post(new URL("/api/admin/media", origin).toString(), {
      data: {},
      headers: { origin },
      maxRedirects: 0,
    });
    expect(mediaCreateResponse.status()).toBe(canManageMedia ? 400 : 403);

    const mediaDeleteResponse = await api.delete(new URL("/api/admin/media/x", origin).toString(), {
      headers: { origin },
      maxRedirects: 0,
    });
    expect(mediaDeleteResponse.status()).toBe(canManageMedia ? 400 : 403);

    for (const path of [
      "/api/admin/reports/analytics.csv",
      "/api/admin/reports/inventory-aging.csv",
      "/api/admin/reports/sales.csv",
    ]) {
      const reportResponse = await api.get(new URL(path, origin).toString(), {
        maxRedirects: 0,
      });
      expect(reportResponse.status()).toBe(canReadReports ? 200 : 403);
    }

    const testRunnerStatusResponse = await api.get(
      new URL("/api/admin/test-runner", origin).toString(),
      { maxRedirects: 0 },
    );
    expect(testRunnerStatusResponse.status()).toBe(role.label === "Super Admin" ? 200 : 403);

    if (role.label !== "Super Admin") {
      const testRunnerStartResponse = await api.post(
        new URL("/api/admin/test-runner", origin).toString(),
        { data: {}, headers: { origin }, maxRedirects: 0 },
      );
      expect(testRunnerStartResponse.status()).toBe(403);
    }

    const imageUploadAuthResponse = await api.get(
      new URL("/api/imagekit/auth", origin).toString(),
      { maxRedirects: 0 },
    );
    if (canAuthorizeImageUploads) {
      expect([200, 503]).toContain(imageUploadAuthResponse.status());
    } else {
      expect(imageUploadAuthResponse.status()).toBe(403);
    }

    const phonePeDiagnosticsResponse = await api.get(
      new URL("/api/payments/phonepe/diagnostics", origin).toString(),
      { maxRedirects: 0 },
    );
    expect(phonePeDiagnosticsResponse.status()).toBe(canManageOrders ? 200 : 307);

    if (role.label === "Admin") {
      await page.goto("/admin/users");
      await expect(page.getByText("Read-only access").first()).toBeVisible();
      await expect(page.getByRole("button", { name: "Assign" })).toHaveCount(0);
      await expect(page.getByLabel(/Status for/i)).toHaveCount(0);

      await page.goto("/admin/roles");
      await expect(page.getByRole("button", { name: "Save permissions" })).toHaveCount(0);
    }
  });
}
