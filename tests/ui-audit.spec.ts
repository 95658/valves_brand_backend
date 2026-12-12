import { test, expect, Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
] as const;

async function assertNoHorizontalOverflow(page: Page) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth).toBeLessThanOrEqual(innerWidth);
}

async function assertH1BelowHeader(page: Page) {
  const header = page.locator("header").first();
  const h1 = page.locator("h1").first();
  if ((await header.count()) > 0 && (await h1.count()) > 0) {
    const headerBox = await header.boundingBox();
    const h1Box = await h1.boundingBox();
    expect(headerBox).not.toBeNull();
    expect(h1Box).not.toBeNull();
    if (headerBox && h1Box) {
      expect(h1Box.y).toBeGreaterThan(headerBox.y + headerBox.height);
    }
  }
}

async function assertPrimaryButtonsInViewport(page: Page, viewportWidth: number) {
  const linksAndButtons = page.locator("section a, section button, main button[type='submit']");
  const count = await linksAndButtons.count();
  for (let i = 0; i < Math.min(count, 8); i++) {
    const el = linksAndButtons.nth(i);
    if (!(await el.isVisible())) continue;
    const box = await el.boundingBox();
    if (!box || box.width === 0) continue;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(viewportWidth + 1);
  }
}

test.describe("UI, Layout, RTL & Security Audit", () => {
  for (const vp of VIEWPORTS) {
    test(`SaaS Landing (/) — ${vp.name} EN (LTR) & AR (RTL)`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/", { waitUntil: "networkidle" });

      // Security check: no SUPER ADMIN link or text on public landing page
      const bodyText = await page.locator("body").innerText();
      expect(bodyText.toLowerCase()).not.toContain("super admin");
      expect(await page.locator('a[href="/super-admin"]').count()).toBe(0);

      // EN (LTR) layout checks
      await assertNoHorizontalOverflow(page);
      await assertH1BelowHeader(page);
      await assertPrimaryButtonsInViewport(page, vp.width);

      // Toggle to Arabic (RTL)
      const langBtn = page.getByRole("button", { name: /Switch to Arabic/i });
      await langBtn.click();
      await expect(page.locator("[dir='rtl']").first()).toBeVisible();

      await assertNoHorizontalOverflow(page);
      await assertH1BelowHeader(page);
      await assertPrimaryButtonsInViewport(page, vp.width);
    });

    test(`VALVES Storefront (/?tenant=valves) — ${vp.name} EN (LTR) & AR (RTL)`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/?tenant=valves", { waitUntil: "networkidle" });

      const bodyText = await page.locator("body").innerText();
      expect(bodyText.toLowerCase()).not.toContain("super admin");

      await assertNoHorizontalOverflow(page);
      await assertH1BelowHeader(page);
      await assertPrimaryButtonsInViewport(page, vp.width);

      // Toggle to Arabic (RTL)
      const langBtn = page.getByRole("button", { name: /Switch to Arabic/i });
      await langBtn.click();
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

      await assertNoHorizontalOverflow(page);
      await assertH1BelowHeader(page);
      await assertPrimaryButtonsInViewport(page, vp.width);
    });

    test(`Onboarding (/onboarding) — ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/onboarding", { waitUntil: "networkidle" });

      await assertNoHorizontalOverflow(page);
      await assertH1BelowHeader(page);
      await assertPrimaryButtonsInViewport(page, vp.width);
    });

    test(`Admin Login (/admin) — ${vp.name} EN & AR + No Exposed Credentials`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/admin", { waitUntil: "networkidle" });

      // Security: no pre-filled credentials, passwords, or demo role hints
      const emailVal = await page.locator('input[type="email"]').inputValue();
      const passVal = await page.locator('input[type="password"]').inputValue();
      expect(emailVal).toBe("");
      expect(passVal).toBe("");

      const bodyText = await page.locator("body").innerText();
      expect(bodyText.toLowerCase()).not.toContain("valves2026");
      expect(bodyText.toLowerCase()).not.toContain("valves-owner-2026");
      expect(bodyText.toLowerCase()).not.toContain("owner@valves.eg");
      expect(bodyText.toLowerCase()).not.toContain("quick demo");

      await assertNoHorizontalOverflow(page);

      // Toggle AR in Admin login
      const arBtn = page.getByRole("button", { name: /AR/i });
      if ((await arBtn.count()) > 0) {
        await arBtn.first().click();
        await assertNoHorizontalOverflow(page);
      }
    });

    test(`Super Admin Login (/super-admin) — ${vp.name} No Exposed Credentials`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto("/super-admin", { waitUntil: "networkidle" });

      const emailVal = await page.locator('input[type="email"]').inputValue();
      const passVal = await page.locator('input[type="password"]').inputValue();
      expect(emailVal).toBe("");
      expect(passVal).toBe("");

      const htmlContent = await page.content();
      expect(htmlContent.toLowerCase()).not.toContain("valves-super-2026");
      expect(htmlContent.toLowerCase()).not.toContain("super@valves.eg");

      await assertNoHorizontalOverflow(page);
    });
  }

  test("Onboarding E2E — 3-step validation, alignment & new tenant provisioning", async ({
    page,
  }) => {
    const uniqueSlug = `e2ebrand-${Date.now().toString(36)}`;
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/onboarding", { waitUntil: "networkidle" });

    await assertNoHorizontalOverflow(page);
    await assertH1BelowHeader(page);

    // Step 1 validation: clicking CONTINUE with empty fields shows alert
    await page.getByRole("button", { name: /CONTINUE/i }).click();
    await expect(page.getByText(/Brand name and subdomain slug/i)).toBeVisible();

    // Fill Step 1
    await page.getByPlaceholder("e.g. KINETIC CAIRO").fill("E2E Brand");
    await page.getByPlaceholder("testbrand").fill(uniqueSlug);
    const continueBtn = page.getByRole("button", { name: /CONTINUE/i });
    const btnBox = await continueBtn.boundingBox();
    expect(btnBox).not.toBeNull();
    expect(btnBox!.height).toBeGreaterThanOrEqual(36);
    await continueBtn.click();

    // Step 2: Color & Currency
    await page.getByRole("button", { name: "Select color #1E40AF" }).click();
    await page.locator("select").selectOption("EGP");
    await page.getByRole("button", { name: /CONTINUE/i }).click();

    // Step 3: Admin Account Creation & Provisioning
    await page.getByPlaceholder("Ahmed Abdelfatah").fill("E2E Founder");
    await page.getByPlaceholder("founder@yourbrand.eg").fill(`founder@${uniqueSlug}.eg`);
    await page.getByPlaceholder("••••••••").fill("securepass123");

    const [onboardRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/onboarding") && res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /PROVISION STORE/i }).click(),
    ]);
    expect(onboardRes.status()).toBe(201);

    await page.waitForURL(new RegExp(`/admin\\?tenant=${uniqueSlug}`), { timeout: 10_000 });
    await expect(page.getByText("OPERATIONS OVERVIEW")).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});
