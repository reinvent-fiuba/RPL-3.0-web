import { test, expect } from "@playwright/test";
import { Page } from "@playwright/test";
import { loginViaUI } from "./helpers/auth";

/** The course sidebar starts closed (on every screen size); the top bar's menu button opens it. */
async function openCourseSidebar(page: Page) {
  await page.getByRole("button", { name: "Mostrar u ocultar el menú del curso" }).click();
}

test.describe("Navigation", () => {
  test.beforeEach(async ({ page }) => {
    await loginViaUI(page, "student1", "password123");
  });

  test("courses page lists at least one course", async ({ page }) => {
    await expect(page).toHaveURL(/\/courses$/);
    // Wait for cards to render (at least one "Abrir" or "Inscribirse" button)
    await expect(page.getByRole("button", { name: /abrir|inscribirse/i }).first()).toBeVisible();
  });

  test("opening a course navigates to its dashboard", async ({ page }) => {
    await page.getByRole("button", { name: /abrir/i }).first().click();
    await expect(page).toHaveURL(/\/courses\/\d+\/dashboard/);
  });

  test("sidebar Actividades link goes to the activities page", async ({ page }) => {
    await page.getByRole("button", { name: /abrir/i }).first().click();
    await expect(page).toHaveURL(/\/courses\/\d+\/dashboard/);

    await openCourseSidebar(page);
    await page.getByRole("navigation", { name: "Menú del curso" }).getByRole("button", { name: /actividades/i }).click();
    await expect(page).toHaveURL(/\/courses\/\d+\/activities/);
    await expect(page.getByText(/actividades/i).first()).toBeVisible();
  });

  test("clicking an activity card opens the solver", async ({ page }) => {
    await page.getByRole("button", { name: /abrir/i }).first().click();
    await openCourseSidebar(page);
    await page.getByRole("navigation", { name: "Menú del curso" }).getByRole("button", { name: /actividades/i }).click();
    await expect(page).toHaveURL(/\/courses\/\d+\/activities/);

    await page.getByRole("main").locator("[data-activityid]").first().click();
    await expect(page).toHaveURL(/\/courses\/\d+\/activities\/\d+/);
  });

  test("an activity card can be opened with the keyboard", async ({ page }) => {
    await page.getByRole("button", { name: /abrir/i }).first().click();
    await openCourseSidebar(page);
    await page.getByRole("navigation", { name: "Menú del curso" }).getByRole("button", { name: /actividades/i }).click();

    const card = page.getByRole("main").getByRole("link").first();
    await card.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/courses\/\d+\/activities\/\d+/);
  });
});

test.describe("Course menu on a phone", () => {
  test.use({ viewport: { width: 390, height: 800 } });

  test("closes when something is chosen or the page behind it is touched", async ({ page }) => {
    await loginViaUI(page, "student1", "password123");
    await page.getByRole("button", { name: /abrir/i }).first().click();
    await expect(page).toHaveURL(/\/dashboard/);
    const menu = page.getByRole("navigation", { name: "Menú del curso" });
    await expect(menu).toBeHidden(); // so the keyboard doesn't reach it either

    await openCourseSidebar(page);
    await menu.getByRole("button", { name: /actividades/i }).click();
    await expect(page).toHaveURL(/\/activities$/);
    await expect(menu).toBeHidden();

    await openCourseSidebar(page);
    await expect(menu).toBeVisible();
    await page.mouse.click(350, 500);
    await expect(menu).toBeHidden();
    await expect(page).toHaveURL(/\/activities$/);
  });
});

test("every field of the forms has a label", async ({ page }) => {
  const unlabelled = () => page.locator("input, select, textarea").evaluateAll((fields) =>
    fields.filter((f) => !(f as HTMLInputElement).labels?.length && !f.getAttribute("aria-label")).map((f) => f.outerHTML.slice(0, 120)));
  for (const path of ["/signup", "/forgot-password", "/user/change-password?token=x"]) {
    await page.goto(path);
    await expect(page.locator("form input").first()).toBeVisible();
    expect(await unlabelled(), path).toEqual([]);
  }
  await loginViaUI(page, "student1", "password123");
  await page.goto("/profile");
  await expect(page.getByLabel("Apellido")).toBeVisible();
  expect(await unlabelled()).toEqual([]);
});
