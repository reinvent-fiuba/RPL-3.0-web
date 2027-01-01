import { test, expect } from "@playwright/test";
import { loginViaUI } from "./helpers/auth";

test.describe("Authentication", () => {
  test("valid credentials navigate to courses page", async ({ page }) => {
    await loginViaUI(page, "student1", "password123");
    await expect(page).toHaveURL(/\/courses$/);
    await expect(page.getByText(/cursos/i).first()).toBeVisible();
  });

  test("invalid credentials show an error message", async ({ page }) => {
    await page.goto("/login");
    await page.locator('input[type="text"]').fill("student1");
    await page.locator('input[type="password"]').fill("wrongpassword");
    await page.getByRole("button", { name: /ingresar/i }).click();

    await expect(page.getByText(/usuario o contraseña incorrectos/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  for (const next of ["javascript:document.title='ran'", "https://example.test/login", "//example.test", "/.//example.test"]) {
    test(`a link can't send the person to ${next} after logging in`, async ({ page }) => {
      await page.goto(`/login?next=${encodeURIComponent(next)}`);
      await page.locator('input[type="text"]').fill("student1");
      await page.locator('input[type="password"]').fill("password123");
      await page.getByRole("button", { name: /ingresar/i }).click();
      await page.waitForURL("http://localhost:8088/courses");
      expect(await page.title()).not.toBe("ran");
    });
  }

  test("logout redirects to login page", async ({ page }) => {
    await loginViaUI(page, "student1", "password123");

    // Open avatar dropdown and click logout
    await page.getByRole("button", { name: "Menú de usuario" }).click();
    await page.getByText(/cerrar sesión/i).click();

    await expect(page).toHaveURL(/\/login/);
  });
});
