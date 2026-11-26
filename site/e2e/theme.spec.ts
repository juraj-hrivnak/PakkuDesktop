import { expect, test } from "@playwright/test";

test.describe("theme default and persistence", () => {
  test("yellow is the default; choice is remembered across reload and routes", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "pakku-yellow");

    await page.locator("#themeBtn").click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "pakku");
    await expect
      .poll(async () => page.evaluate(() => localStorage.getItem("pakku-theme")))
      .toBe("pakku");

    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "pakku");

    await page.goto("/download/");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "pakku");
  });
});
