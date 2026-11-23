import { expect, test } from "@playwright/test";

const heroSelector = 'section[aria-labelledby="jewellery-hero-title"]';

test.beforeEach(async ({ page }) => {
  // Hero media is self-hosted; unrelated remote catalogue images are unnecessary here.
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    return ["localhost", "127.0.0.1"].includes(url.hostname) ? route.continue() : route.abort();
  });
});

test("completes the craft sequence, replays it, and pauses its shared timeline", async ({
  page,
}) => {
  await page.goto("/");
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-phase", "settled");
  await hero.getByRole("button", { name: "Replay the craftsmanship to jewellery story" }).click();
  await expect(hero).toHaveAttribute("data-phase", "intro");
  await expect(hero.getByRole("link", { name: "Explore Collection" })).toBeVisible();
  await page.waitForTimeout(300);
  await hero.getByRole("button", { name: "Pause hero animation" }).click();
  await expect(hero).toHaveAttribute("data-paused", "true");
  await expect
    .poll(() =>
      hero.evaluate((section) =>
        section
          .getAnimations({ subtree: true })
          .filter(
            (animation) => animation instanceof CSSAnimation && animation.playState !== "finished",
          )
          .every((animation) => animation.playState === "paused"),
      ),
    )
    .toBe(true);
  const timelines = await hero.evaluate((section) =>
    section
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation)
      .map((animation) => ({
        duration: animation.effect?.getTiming().duration,
        paused: animation.playState === "paused",
        time: Number(animation.currentTime),
      })),
  );
  expect(timelines.some((timeline) => timeline.duration === 4000)).toBe(true);
  await page.waitForTimeout(200);
  const currentTimes = await hero.evaluate((section) =>
    section
      .getAnimations({ subtree: true })
      .filter((animation) => animation instanceof CSSAnimation)
      .map((animation) => Number(animation.currentTime)),
  );
  expect(currentTimes).toEqual(timelines.map((timeline) => timeline.time));
  await hero.getByRole("button", { name: "Resume hero animation" }).click();
  await expect(hero).toHaveAttribute("data-phase", "settled", { timeout: 6000 });
  await expect(hero.getByRole("heading", { name: "Where Art Becomes Adornment." })).toBeVisible();
});

test("keeps the jewel and copy separate across phone, tablet, and desktop layouts", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = page.locator(heroSelector);
  for (const width of [320, 390, 768, 1280, 1440]) {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
    await expect(hero).toBeVisible();
    await expect.poll(() => hero.evaluate((section) => section.clientWidth)).toBe(width);
    const layout = await hero.evaluate((section) => {
      const heading = section.querySelector("h1")!;
      const jewel = section.querySelector("figure img")!;
      const headingBox = heading.getBoundingClientRect();
      const jewelBox = jewel.getBoundingClientRect();
      return {
        width: section.getBoundingClientRect().width,
        headingFits: heading.scrollWidth <= heading.clientWidth + 1,
        separated: jewelBox.bottom <= headingBox.top || jewelBox.left >= headingBox.right,
        loaded:
          (jewel as HTMLImageElement).complete && (jewel as HTMLImageElement).naturalWidth > 0,
        linksFit: [...section.querySelectorAll("a, button")].every((link) => {
          const bounds = link.getBoundingClientRect();
          return (
            !bounds.width ||
            (bounds.left >= -1 && bounds.right <= innerWidth + 1 && bounds.height >= 44)
          );
        }),
      };
    });
    expect(layout, `Viewport ${width}px`).toMatchObject({
      width,
      headingFits: true,
      separated: true,
      loaded: true,
      linksFit: true,
    });
  }
  await expect(hero.getByRole("link", { name: "Explore Collection" })).toHaveAttribute(
    "href",
    "/shop",
  );
  await hero.getByRole("link", { name: "Discover Our Craft" }).click();
  await expect(page).toHaveURL(/#our-craft$/);
  await expect(page.locator("#our-craft")).toBeInViewport();
});

test("interpolates pointer and scroll effects and cleans up on navigation", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-phase", "settled");
  const bounds = (await hero.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * 0.85, bounds.y + 200);
  await expect
    .poll(() =>
      hero.evaluate((section) =>
        parseFloat((section as HTMLElement).style.getPropertyValue("--pointer-x")),
      ),
    )
    .toBeGreaterThan(1);
  await page.evaluate(() => window.scrollTo(0, 200));
  await expect
    .poll(() =>
      hero.evaluate((section) =>
        parseFloat((section as HTMLElement).style.getPropertyValue("--scroll-y")),
      ),
    )
    .toBeGreaterThan(1);
  await expect
    .poll(() =>
      hero.evaluate((section) =>
        parseFloat((section as HTMLElement).style.getPropertyValue("--glow-opacity")),
      ),
    )
    .toBeLessThan(1);
  await page.evaluate(() => window.scrollTo(0, 0));
  await hero.getByRole("link", { name: "Explore Collection" }).click();
  await expect(page).toHaveURL(/\/shop$/);
  await expect(hero).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("respects reduced motion and provides visible keyboard focus", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const hero = page.locator(heroSelector);
  await expect(hero).toHaveAttribute("data-motion", "false");
  await expect(hero.getByRole("button", { name: "Pause hero animation" })).toHaveCount(0);
  expect(await hero.evaluate((section) => section.getAnimations({ subtree: true }).length)).toBe(0);
  const primary = hero.getByRole("link", { name: "Explore Collection" });
  await primary.focus();
  expect(await primary.evaluate((link) => getComputedStyle(link).outlineStyle)).toBe("solid");
});

test("uses a static composition instead of delaying the hero on slow media", async ({ page }) => {
  await page.route("**/cinematic/artisan.webp", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1800));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const hero = page.locator(heroSelector);
  await expect(hero.getByRole("heading")).toBeVisible();
  await expect(hero.getByRole("link", { name: "Explore Collection" })).toBeVisible();
  await expect(hero).toHaveAttribute("data-phase", "settled");
  await page.waitForTimeout(2100);
  await expect(hero).toHaveAttribute("data-phase", "settled");
});

test("recovers from missing media without broken product images or blocked actions", async ({
  page,
}) => {
  await page.route("**/kodagu/earring.webp", (route) => route.abort());
  await page.route("**/cinematic/artisan.webp", (route) => route.abort());
  await page.goto("/");
  const hero = page.locator(heroSelector);
  const necklace = hero.getByRole("img", {
    name: "Gold-toned necklace with five delicate leaf pendants",
  });
  await expect(necklace).toBeVisible();
  await expect(
    hero.getByRole("button", { name: "Replay the craftsmanship to jewellery story" }),
  ).toHaveCount(0);
  await page.route("**/kodagu/necklace.webp", (route) => route.abort());
  await page.reload();
  await expect(hero.locator("figure").getByText("Artistry in", { exact: false })).toBeVisible();
  await expect(hero.locator("figure img")).toHaveCount(0);
  await expect(hero.getByRole("link", { name: "Explore Collection" })).toBeVisible();
});

test("renders a complete static hero without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: baseURL ?? "http://localhost:3000",
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    const hero = page.locator(heroSelector);
    await expect(hero.getByRole("heading", { name: "Where Art Becomes Adornment." })).toBeVisible();
    await expect(hero.getByRole("link", { name: "Explore Collection" })).toBeVisible();
    await expect(hero.locator("figure img")).toBeVisible();
    expect(
      await hero
        .locator("figure img")
        .evaluate((image) => (image as HTMLImageElement).naturalWidth),
    ).toBeGreaterThan(0);
  } finally {
    await context.close();
  }
});
