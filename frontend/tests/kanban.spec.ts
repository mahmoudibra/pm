import { expect, test, type Page } from "@playwright/test";

// Unique user per test run to avoid collisions
const TEST_USER = `e2e_${Date.now()}`;
const TEST_PASS = "testpass123";

async function login(page: Page) {
  await page.goto("/");
  await page.getByPlaceholder("Username").fill(TEST_USER);
  await page.getByPlaceholder("Password").fill(TEST_PASS);
  await page.locator("form").getByRole("button", { name: /sign in/i }).click();
  await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
}

test.describe.serial("Kanban E2E", () => {
  test("registers and logs in", async ({ page }) => {
    await page.goto("/");

    // Switch to Register tab
    await page.getByRole("button", { name: /register/i }).click();
    await page.getByPlaceholder("Username (3-30 characters)").fill(TEST_USER);
    await page.getByPlaceholder("Password (min 6 characters)").fill(TEST_PASS);
    await page.getByPlaceholder("Confirm password").fill(TEST_PASS);
    await page.getByRole("button", { name: /create account/i }).click();

    // Wait for success message, then auto-switch to sign in
    await expect(page.getByText("Account created")).toBeVisible();

    // Wait for the register form to disappear (confirm password field gone)
    await expect(page.getByPlaceholder("Confirm password")).not.toBeVisible({ timeout: 5000 });
    await page.getByPlaceholder("Username").fill(TEST_USER);
    await page.getByPlaceholder("Password").fill(TEST_PASS);
    await page.locator("form").getByRole("button", { name: /sign in/i }).click();

    // Board should load with default columns
    await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
    await expect(page.locator('[data-testid^="column-"]')).toHaveCount(5);
  });

  test("adds a card to a column", async ({ page }) => {
    await login(page);

    const firstColumn = page.locator('[data-testid^="column-"]').first();
    await firstColumn.getByRole("button", { name: /add a card/i }).click();
    await firstColumn.getByPlaceholder("Card title").fill("E2E Test Card");
    await firstColumn.getByPlaceholder("Details").fill("Created by Playwright");
    await firstColumn.getByRole("button", { name: /add card/i }).click();

    // Card should appear
    await expect(firstColumn.getByText("E2E Test Card")).toBeVisible();
  });

  test("renames a column", async ({ page }) => {
    await login(page);

    const firstColumn = page.locator('[data-testid^="column-"]').first();
    const titleInput = firstColumn.getByLabel("Column title");
    await titleInput.clear();
    await titleInput.fill("Renamed Column");
    await titleInput.blur();

    // Reload to verify persistence
    await page.reload();
    await expect(page.getByRole("heading", { name: "Kanban Studio" })).toBeVisible();
    const updatedColumn = page.locator('[data-testid^="column-"]').first();
    await expect(updatedColumn.getByLabel("Column title")).toHaveValue("Renamed Column");
  });
});
