/** Several people use the same browser in the faculty's labs. */
import { test, expect, type Page } from "@playwright/test";
import { loginViaUI, USERS_API } from "./helpers/auth";

const userMenu = (page: Page) => page.getByRole("button", { name: "Menú de usuario" });

async function logIn(page: Page, user: string) {
  await page.locator('input[type="text"]').fill(user);
  await page.locator('input[type="password"]').fill("password123");
  await page.getByRole("button", { name: /ingresar/i }).click();
}

async function logOut(page: Page) {
  await userMenu(page).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("menuitem", { name: "Cerrar sesión" }).click();
  await page.waitForURL(/\/login/);
}

test("the next person to log in starts at the courses, not at the previous one's page", async ({ page }) => {
  await loginViaUI(page, "student1", "password123");
  await page.goto("/profile");
  await logOut(page);
  expect(new URL(page.url()).search).toBe("");
  await logIn(page, "student2");
  await page.waitForURL("**/courses");
});

test("the other tabs follow when someone logs out and another person logs in", async ({ page, context }) => {
  await loginViaUI(page, "student1", "password123");
  const other = await context.newPage();
  await other.goto("/profile");
  const username = (tab: Page, name: string) => tab.getByRole("main").getByText(name, { exact: true });
  await expect(username(other, "student1")).toBeVisible();

  await logOut(page);
  await other.waitForURL(/\/login$/);

  await logIn(page, "student2");
  await other.waitForURL("**/courses");
  await other.goto("/profile");
  await expect(username(other, "student2")).toBeVisible();
});

test("a teacher's unsaved work stays on screen but isn't sent as the person who logged in from another tab", async ({ page, context }) => {
  await loginViaUI(page, "teacher", "password123");
  await page.getByRole("button", { name: /abrir/i }).first().click();
  await page.waitForURL(/\/courses\/\d+\/dashboard/);
  const courseId = page.url().match(/courses\/(\d+)/)![1];
  const editor = await context.newPage();
  await editor.goto(`/courses/${courseId}/activities`);
  const activityId = await editor.locator("[data-activityid]").first().getAttribute("data-activityid");
  await editor.goto(`/courses/${courseId}/activities/${activityId}/edit`);
  const statement = editor.getByPlaceholder(/^Enunciado del problema/);
  await statement.fill("Sin guardar");

  const asked = editor.waitForEvent("dialog").then((dialog) => dialog.dismiss());
  await logOut(page);
  await asked;
  await logIn(page, "student1");
  await page.waitForURL("**/courses");
  await expect(statement).toHaveValue("Sin guardar");

  const saving = editor.waitForRequest((r) => r.method() === "PATCH" || r.method() === "PUT");
  await editor.getByRole("button", { name: "Guardar cambios" }).click();
  expect((await saving).headers().authorization).toBeUndefined();
  await expect(editor.getByText("Guardado")).toHaveCount(0);
  await expect(statement).toHaveValue("Sin guardar");
});

test("a failed profile request doesn't log the person out", async ({ page }) => {
  await loginViaUI(page, "student1", "password123");
  let failing = true;
  await page.route(`${USERS_API}/auth/profile`, (route) =>
    failing ? route.fulfill({ status: 503, json: { detail: "Service Unavailable" } }) : route.continue());
  await page.goto("/profile");
  await expect(page.getByText("No se pudo cargar tu perfil.")).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(userMenu(page)).toBeVisible();
  await expect(page).toHaveURL(/\/profile$/);
});
