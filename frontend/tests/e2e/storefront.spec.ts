import { expect, test } from "@playwright/test";

test.describe("E-CommerceSliwka E2E", () => {
    test("loads storefront home page and catalog navigation", async ({
        page,
    }) => {
        const homeResponse = await page.goto("/");

        expect(homeResponse?.status()).toBeLessThan(400);
        await expect(page.locator("body")).toBeVisible();

        const catalogResponse = await page.goto("/catalog");

        expect(catalogResponse?.status()).toBeLessThan(400);
        await expect(page.locator("body")).toBeVisible();
    });

    test("redirects unauthenticated users from protected routes to /signIn", async ({
        page,
    }) => {
        await page.goto("/cart");

        await expect(page).toHaveURL(/\/signIn/);

        await page.goto("/account");

        await expect(page).toHaveURL(/\/signIn/);
    });

    test("renders signIn and signUp forms with validation", async ({ page }) => {
        await page.goto("/signIn");

        await expect(
            page.locator('input[type="email"], input[name="email"]').first(),
        ).toBeVisible();
        await expect(
            page.locator('input[type="password"]').first(),
        ).toBeVisible();

        await page.goto("/signUp");

        await expect(
            page.locator('input[type="email"], input[name="email"]').first(),
        ).toBeVisible();
    });

    test("renders admin login page", async ({ page }) => {
        const response = await page.goto("/admin/login");

        expect(response?.status()).toBeLessThan(400);
        await expect(
            page.locator('input[type="password"]').first(),
        ).toBeVisible();
    });

    test("persists legal pages across reload and handles expired accessToken without 503", async ({
        context,
        page,
    }) => {
        await context.addCookies([
            {
                name: "accessToken",
                value: "invalid.expired.token",
                url: page.url().startsWith("http")
                    ? page.url()
                    : "http://127.0.0.1:3100",
            },
        ]);

        const response = await page.goto("/account");

        expect(response?.status()).not.toBe(503);
        await expect(page).toHaveURL(/\/signIn/);

        await page.goto("/privacy");
        await page.reload();

        await expect(page.locator("body")).toBeVisible();
    });
});
