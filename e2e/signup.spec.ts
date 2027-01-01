import { test, expect } from "@playwright/test";

test("a new student signs up choosing university and degree", async ({ page }) => {
  const username = `nuevo${Date.now()}`;
  await page.goto("/signup");
  const degree = page.getByLabel("Carrera");
  await page.getByLabel("Universidad").selectOption("FIUBA");
  await degree.selectOption("Ingeniería en Informática");
  const inputs = page.locator("form input");
  for (const [i, value] of ["Nora", "Nueva", "123456", `${username}@example.com`, username, "password123"].entries()) {
    await inputs.nth(i).fill(value);
  }
  const answer = page.waitForResponse((r) => r.url().endsWith("/auth/signup") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  expect(await (await answer).json()).toMatchObject({ username, university: "FIUBA", degree: "Ingeniería en Informática" });
  await expect(page.getByText("¡Cuenta creada!")).toBeVisible();
});

test("signing up with an invalid username says which ones are valid", async ({ page }) => {
  await page.goto("/signup");
  await page.getByLabel("Universidad").selectOption("FIUBA");
  await page.getByLabel("Carrera").selectOption("Ingeniería en Informática");
  const inputs = page.locator("form input");
  for (const [i, value] of ["Nora", "Nueva", "123456", `nora${Date.now()}@example.com`, "nora núñez", "password123"].entries()) {
    await inputs.nth(i).fill(value);
  }
  await page.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(page.locator("form").getByText(/letras sin acentos, números, guiones/)).toBeVisible();
});
