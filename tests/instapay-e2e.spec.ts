import { test, expect } from "@playwright/test";

const TEST_ADMIN_EMAIL = process.env.TEST_ADMIN_EMAIL || "owner@valves.eg";
const TEST_ADMIN_PASSWORD = process.env.TEST_ADMIN_PASSWORD || "valves-owner-2026";

test.describe("Direct InstaPay Lifecycle E2E", () => {
  test("Admin setup -> Storefront InstaPay checkout -> Proof -> Order verify -> Finance sync", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. Admin Login & Settings Setup (/admin/settings)
    await page.goto("/admin", { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill(TEST_ADMIN_EMAIL);
    await page.locator('input[type="password"]').fill(TEST_ADMIN_PASSWORD);
    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/admin/auth/login") && res.status() === 200
      ),
      page.getByRole("button", { name: /ENTER CONTROL CENTER/i }).click(),
    ]);
    await expect(page.getByText("OPERATIONS OVERVIEW")).toBeVisible();

    // Capture baseline settled revenue from /api/admin/finance/pnl
    const baselinePnlRes = await page.request.get("/api/admin/finance/pnl?range=30D");
    expect(baselinePnlRes.ok()).toBeTruthy();
    const baselinePnl = await baselinePnlRes.json();
    const baselineSettledEgp: number = baselinePnl.codTracker.settledEgp;

    // Configure InstaPay & Cairo shipping fee in /admin/settings
    await page.goto("/admin/settings", { waitUntil: "networkidle" });
    await expect(page.getByText("PAYMENTS, SHIPPING & WHATSAPP AUTOMATION")).toBeVisible();

    const instapayLinkInput = page.getByPlaceholder("https://ipn.eg/S/valves/instapay");
    const instapayHandleInput = page.getByPlaceholder("valves@instapay");
    await instapayLinkInput.fill("https://ipn.eg/S/valves/instapay/test123");
    await instapayHandleInput.fill("valves@instapay");

    // Set Cairo fee to 75
    const cairoRow = page.locator("div", { hasText: /^Cairo/ }).filter({ has: page.locator('input[type="number"]') }).first();
    await cairoRow.locator('input[type="number"]').first().fill("75");

    await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/admin/settings") && res.request().method() === "PUT" && res.status() === 200
      ),
      page.getByRole("button", { name: /SAVE/i }).click(),
    ]);

    // Reload and assert persistence
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByPlaceholder("https://ipn.eg/S/valves/instapay")).toHaveValue(
      "https://ipn.eg/S/valves/instapay/test123"
    );
    await expect(page.getByPlaceholder("valves@instapay")).toHaveValue("valves@instapay");

    // 2. Storefront Checkout & InstaPay Link Generation (/?tenant=valves)
    await page.goto("/?tenant=valves", { waitUntil: "networkidle" });
    await page.getByRole("heading", { name: "KINETIC OVERSIZED HOODIE" }).first().click();
    await page.getByRole("button", { name: /ADD TO SHOPPING BAG/i }).click();

    await page.getByRole("button", { name: /PROCEED TO CHECKOUT/i }).click();

    await page.getByPlaceholder("Ahmed El-Sayed").fill("InstaPay Patron");
    await page.getByPlaceholder("01012345678").fill("01099887766");
    await page.locator("form select").selectOption("Cairo");
    await page.getByPlaceholder("New Cairo / Zamalek").fill("New Cairo");
    await page.getByPlaceholder("Building 14, Street 9, Apt 3").fill("Villa 99, 5th Settlement");

    // Assert Cairo shipping fee (75 EGP) and accurate total (1,850 + 75 = 1,925 EGP)
    await expect(page.getByText("75 EGP").last()).toBeVisible();
    await expect(page.getByText("1,925 EGP").last()).toBeVisible();

    // Select InstaPay & Checkout
    await page.getByText("INSTAPAY DIRECT LINK (ZERO FEES)").click();

    const [orderRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/api/store/orders") && res.request().method() === "POST"
      ),
      page.getByRole("button", { name: /GENERATE INSTAPAY LINK & CHECKOUT/i }).click(),
    ]);

    expect(orderRes.status()).toBe(201);
    const orderJson = await orderRes.json();
    expect(orderJson.data.paymentMethod).toBe("INSTAPAY");
    expect(orderJson.data.paymentStatus).toBe("PENDING_VERIFICATION");
    const orderNumber: string = orderJson.data.orderNumber;

    // Assert InstaPay Payment Panel
    await expect(page.getByText("COMPLETE INSTAPAY TRANSFER")).toBeVisible();
    await expect(page.getByText(`#${orderNumber}`)).toBeVisible();
    await expect(page.getByText("1,925 EGP").first()).toBeVisible();

    const openInstaPayLink = page.getByRole("link", { name: /OPEN INSTAPAY/i });
    await expect(openInstaPayLink).toBeVisible();
    const href = await openInstaPayLink.getAttribute("href");
    expect(href).toContain("https://ipn.eg/S/valves/instapay/test123");
    expect(href).toContain(orderNumber);

    // Test Copy Amount & Copy IPA Handle buttons
    const copyButtons = page.getByRole("button", { name: /^COPY$/i });
    await copyButtons.nth(0).click();
    await expect(page.getByRole("button", { name: /^COPIED$/i }).first()).toBeVisible();
    await copyButtons.nth(0).click(); // second COPY button (IPA Handle)
    await expect(page.getByText("valves@instapay")).toBeVisible();

    // 3. Payment Proof Submission
    await page.getByPlaceholder(/InstaPay Reference/i).fill("IPN-99887766");
    const [proofRes] = await Promise.all([
      page.waitForResponse(
        (res) =>
          res.url().includes(`/api/store/orders/${orderNumber}/payment-proof`) &&
          res.request().method() === "PATCH"
      ),
      page.getByRole("button", { name: /SUBMIT PAYMENT PROOF/i }).click(),
    ]);
    expect(proofRes.status()).toBe(200);
    await expect(page.getByText(/Transfer proof submitted/i)).toBeVisible();

    // 4. Admin Verification & Finance Sync (/admin/orders & /admin/finance)
    await page.goto("/admin/orders", { waitUntil: "networkidle" });
    await page.getByLabel("Filter by payment status").selectOption("PENDING_VERIFICATION");

    const orderRow = page.locator("tr", { hasText: orderNumber }).first();
    await expect(orderRow).toBeVisible();
    await orderRow.click();

    // Assert drawer shows IPN-99887766 and Confirm InstaPay Payment button
    await expect(page.getByText("REF: IPN-99887766").last()).toBeVisible();

    const [verifyRes] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().includes("/verify-payment") && res.request().method() === "PATCH"
      ),
      page.getByRole("button", { name: /Confirm InstaPay Payment/i }).last().click(),
    ]);
    expect(verifyRes.status()).toBe(200);
    await expect(page.getByText(/INSTAPAY VERIFICATION \(PAID\)/i)).toBeVisible();

    // Verify /admin/finance reflects the settled 1,925 EGP
    await page.goto("/admin/finance", { waitUntil: "networkidle" });
    const expectedSettled = baselineSettledEgp + 1925;
    await expect(
      page.getByText(`${expectedSettled.toLocaleString()} EGP`).first()
    ).toBeVisible();
  });
});
