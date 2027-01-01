/**
 * A teacher builds an activity, a student solves it and the teacher reads what they sent, all by
 * clicking. Needs the real runner: E2E_REAL_RUNNER=1.
 */
import { test, expect, type Page } from "@playwright/test";
import { apiLogin, injectToken, USERS_API } from "./helpers/auth";

/** Replaces the code in the editor. */
async function write(page: Page, code: string) {
  const editor = page.locator(".monaco-editor").first();
  await expect(editor).toBeVisible({ timeout: 30_000 });
  await editor.click();
  await page.keyboard.press("Control+A"); // Desktop Chrome is emulated as Windows, on any computer
  await page.keyboard.press("Delete");
  // Typed text would get the editor's automatic indentation and brackets.
  await page.keyboard.insertText(code);
}

test("from a new activity to a graded submission", async ({ page, request, browser }) => {
  test.skip(process.env.E2E_REAL_RUNNER !== "1", "needs the real runner");
  test.setTimeout(80_000);
  const [teacher, student] = await Promise.all([apiLogin(request, "teacher", "password123"), apiLogin(request, "student3", "password123")]);
  const courses = await (await request.get(`${USERS_API}/courses`, { headers: { Authorization: `Bearer ${student.accessToken}` } })).json();
  const courseId = courses.find((c: { enrolled?: boolean; accepted?: boolean }) => c.enrolled && c.accepted).id;
  const name = `Doble ${Date.now()}`;

  await injectToken(page, teacher);
  await page.goto(`/courses/${courseId}/activities`);
  await page.getByRole("button", { name: "Nueva actividad" }).first().click();
  await page.waitForURL("**/activity/create");
  await page.getByText("Nueva actividad").first().click();
  await page.getByPlaceholder("Nombre de la actividad").fill(name);
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: /categoría/i }).selectOption({ label: "General" });
  await page.getByPlaceholder(/^Enunciado/).fill("Leé un número e imprimí **el doble**.");
  await page.getByRole("button", { name: "Código inicial" }).click();
  await write(page, "int main(void) { return 0; }\n");
  await page.getByRole("button", { name: "Crear actividad" }).click();
  await page.waitForURL("**/edit");
  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await page.getByText("Entrada/Salida").click();
  for (const [test_name, input, output] of [["dos", "2", "4"], ["cinco", "5", "10"]]) {
    await page.getByPlaceholder("ej. test1").fill(test_name);
    await page.getByPlaceholder("stdin…").fill(input);
    await page.getByPlaceholder("stdout…").fill(output);
    await page.getByRole("button", { name: "Agregar test" }).click();
    await expect(page.getByRole("button", { name: `Editar ${test_name}` })).toBeVisible();
  }

  const theirs = await browser.newPage();
  await injectToken(theirs, student);
  await theirs.goto(`/courses/${courseId}/activities`);
  await theirs.getByRole("link", { name }).click();
  await write(theirs, '#include <stdio.h>\nint main(void) {\n  int n;\n  if (scanf("%d", &n) != 1) return 1;\n  printf("%d\\n", n + 2);\n  return 0;\n}\n');
  await theirs.getByRole("button", { name: "Entregar" }).click();
  // 2 + 2 is right by chance; 5 + 2 is not.
  await expect(theirs.getByText("cinco")).toBeVisible({ timeout: 60_000 });
  await expect(theirs.getByText("Fallado").first()).toBeVisible();
  await write(theirs, '#include <stdio.h>\nint main(void) {\n  int n;\n  if (scanf("%d", &n) != 1) return 1;\n  printf("%d\\n", n * 2);\n  return 0;\n}\n');
  await theirs.getByRole("button", { name: "Entregar" }).click();
  await expect(theirs.getByRole("button", { name: "Marcar como solución definitiva" })).toBeVisible({ timeout: 60_000 });
  await theirs.close();

  await page.goto(`/courses/${courseId}/students`);
  await page.getByRole("link", { name: /student 3/i }).click();
  const row = page.getByRole("row", { name: new RegExp(name) });
  await expect(row).toContainText("Resuelta");
  await row.getByRole("button").click();
  const sent = page.getByRole("dialog").getByRole("navigation", { name: "Entregas" }).getByRole("button");
  await expect(sent).toHaveCount(2);
  await sent.nth(1).click();
  await page.getByRole("dialog").getByRole("button", { name: "Código entregado" }).click();
  await expect(page.getByRole("dialog").locator(".view-lines")).toContainText("n + 2".replace(/ /g, "\u00a0"), { timeout: 30_000 });
});
