/**
 * What a teacher manages in a course. Needs the frontend, both APIs and MySQL, with the seed data.
 */
import { test, expect } from "@playwright/test";
import { apiLogin, injectToken, USERS_API, ACTIVITIES_API } from "./helpers/auth";

let courseId: number;

test.beforeEach(async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
  courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;
  await injectToken(page, teacher);
});

test("finds a student and opens the code they sent", async ({ page }) => {
  await page.goto(`/courses/${courseId}/students`);
  await page.getByRole("searchbox").fill("student2");
  const link = page.getByRole("link", { name: /student 2/i });
  await expect(page.getByRole("link", { name: /student/i })).toHaveCount(1);
  await link.click();
  await expect(page.getByRole("heading", { name: /student 2/i })).toBeVisible();

  await page.getByRole("table").getByRole("button").first().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("navigation", { name: "Entregas" }).getByRole("button").first()).toBeVisible();
  await dialog.getByRole("button", { name: "Código entregado" }).click();
  await expect(dialog.locator(".view-lines")).not.toBeEmpty({ timeout: 30_000 });
  await expect(dialog.getByRole("button", { name: "Cargar en el editor" })).toHaveCount(0);
});

test("asks before removing a student", async ({ page }) => {
  await page.goto(`/courses/${courseId}/students`);
  await page.getByRole("button", { name: /^Quitar a Student 3/i }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("link", { name: /student 3/i })).toBeVisible();
});

test("sees submissions by student and by activity", async ({ page }) => {
  await page.goto(`/courses/${courseId}/dashboard`);
  await page.getByRole("button", { name: "Entregas" }).click();
  await expect(page.getByRole("link", { name: /student/i })).toHaveCount(8);
  await page.getByLabel("Fecha").fill("2001-01-01");
  await expect(page.getByRole("row").nth(1).getByRole("cell").nth(1)).toHaveText("0");
  await page.getByRole("button", { name: "Todas las fechas" }).click();
  await page.getByLabel("Ver por").selectOption("activity");
  await expect(page.getByRole("columnheader", { name: "La resolvieron" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Promedio por alumno" })).toBeVisible();
});

test("edits a category, and an activity's tests, and deletes the activity", async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const stamp = Date.now();
  const category = await (await request.post(`${base}/activityCategories`, { headers, data: { name: `Cat ${stamp}`, description: "x" } })).json();
  const activity = await (await request.post(`${base}/activities`, {
    headers,
    multipart: {
      name: `Act ${stamp}`, description: "Hacé **esto**", language: "c", points: "5", category_id: String(category.id),
      compilation_flags: "", active: "true",
      starting_files: { name: "main.c", mimeType: "text/plain", buffer: Buffer.from("int main(void) { return 0; }\n") },
    },
  })).json();
  await request.post(`${base}/activities/${activity.id}/iotests`, { headers, data: { name: "t1", test_in: "1", test_out: "uno" } });

  await page.goto(`/courses/${courseId}/activities/${activity.id}/edit`);
  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await page.getByRole("button", { name: "Editar t1" }).click();
  await page.getByPlaceholder("stdout…").fill("dos");
  await page.getByRole("button", { name: "Guardar test" }).click();
  await expect(page.getByRole("cell", { name: "dos" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "uno" })).toHaveCount(0);

  // The API says why it doesn't save a test this long, and the text stays to be shortened.
  const tooLong = "x".repeat(70_000);
  await page.getByRole("button", { name: "Editar t1" }).click();
  await page.getByPlaceholder("stdout…").fill(tooLong);
  await page.getByRole("button", { name: "Guardar test" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "La salida esperada de la prueba supera el largo máximo." })).toBeVisible();
  await expect(page.getByPlaceholder("stdout…")).toHaveValue(tooLong);

  await page.goto(`/courses/${courseId}/activities`);
  await expect(page.getByRole("link", { name: `Act ${stamp}` })).toContainText("Hacé esto"); // no Markdown marks
  await page.getByRole("button", { name: `Editar la categoría Cat ${stamp}` }).click();
  await page.getByRole("dialog").getByLabel("Nombre").fill(`Renombrada ${stamp}`);
  await page.getByRole("dialog").getByRole("button", { name: "Guardar" }).click();
  await expect(page.getByText(`Renombrada ${stamp}`)).toBeVisible();

  await page.getByRole("button", { name: `Eliminar Act ${stamp}` }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0); // it hides the page from the check below
  await expect(page.getByRole("link", { name: `Act ${stamp}` })).toHaveCount(0);
  await page.reload();
  await expect(page.getByText(`Renombrada ${stamp}`)).toBeVisible();
  await expect(page.getByRole("link", { name: `Act ${stamp}` })).toHaveCount(0);
});

test("creates an inactive activity with its own flags, and students don't see it", async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const student = await apiLogin(request, "student6", "password123");
  const list = async (who: typeof teacher) =>
    (await request.get(`${ACTIVITIES_API}/courses/${courseId}/activities`, { headers: { Authorization: `${who.tokenType} ${who.accessToken}` } })).json();
  const name = `Borrador ${Date.now()}`;

  await page.goto(`/courses/${courseId}/activity/create`);
  await page.getByText("Nueva actividad").first().click();
  await page.getByRole("textbox").first().fill(name);
  await page.keyboard.press("Enter");
  await page.getByRole("combobox", { name: /categoría/i }).selectOption({ label: "General" });
  await page.getByLabel("Flags de compilación").fill("-Wall -DMIO");
  await page.getByRole("button", { name: "Activo", exact: true }).click();
  await page.getByRole("button", { name: /^(Crear|Guardar)/ }).click();
  await page.waitForURL("**/edit");

  const mine = (await list(teacher)).find((a: { name: string }) => a.name === name);
  expect(mine.active).toBe(false);
  await expect(page.getByLabel("Flags de compilación")).toHaveValue("-Wall -DMIO");
  expect((await list(student)).filter((a: { name: string }) => a.name === name)).toEqual([]);
  const seen = await request.get(`${ACTIVITIES_API}/courses/${courseId}/activities/${mine.id}`, { headers: { Authorization: `${student.tokenType} ${student.accessToken}` } });
  expect(seen.status()).toBe(404);
});

test("saves unit tests with the activity, and deletes them", async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const [category] = await (await request.get(`${base}/activityCategories`, { headers })).json();
  const activity = await (await request.post(`${base}/activities`, {
    headers,
    multipart: {
      name: `Unit ${Date.now()}`, description: "x", language: "c", points: "5", category_id: String(category.id), compilation_flags: "", active: "true",
      starting_files: { name: "main.c", mimeType: "text/plain", buffer: Buffer.from("int f(void) { return 0; }\n") },
    },
  })).json();
  const saved = async () => (await request.get(`${base}/activities/${activity.id}`, { headers })).json();

  await page.goto(`/courses/${courseId}/activities/${activity.id}/edit`);
  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await page.getByText("Unit Tests", { exact: true }).click();
  // The untouched template isn't saved, and saving doesn't change how the activity is graded.
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
  expect(await saved()).toMatchObject({ activity_unit_tests_content: "", is_io_tested: false });

  const editor = page.locator(".monaco-editor .view-lines").first();
  await editor.click({ position: { x: 100, y: 30 }, timeout: 30_000 });
  await page.keyboard.press("Control+A"); // Desktop Chrome is emulated as Windows
  await page.keyboard.insertText("// mis tests");
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeVisible();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
  expect(await saved()).toMatchObject({ activity_unit_tests_content: "// mis tests", is_io_tested: false });
  await page.getByRole("button", { name: "Guardar unit tests" }).click();
  await expect(page.getByText("Unit tests guardados")).toBeVisible();

  // Looking at the other tests and saving doesn't change how it is graded: there is a button for that.
  await page.getByText("Entrada/Salida", { exact: true }).click();
  await expect(page.getByText("Guardar cambios")).toBeVisible();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
  expect(await saved()).toMatchObject({ activity_unit_tests_content: "// mis tests", is_io_tested: false });
  await page.getByRole("button", { name: "Corregir con Entrada/Salida" }).click();
  await expect(page.getByText(/^Se corrige con Entrada\/Salida\. No hay tests/)).toBeVisible();
  expect(await saved()).toMatchObject({ is_io_tested: true });
  await page.getByText("Unit Tests", { exact: true }).click();
  await page.getByRole("button", { name: "Corregir con Unit Tests" }).click();
  await expect(page.getByText("Se corrige con Unit Tests.")).toBeVisible();
  expect(await saved()).toMatchObject({ activity_unit_tests_content: "// mis tests", is_io_tested: false });

  await page.getByRole("button", { name: "Eliminar unit tests" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Eliminar" }).click();
  await expect(page.getByText("Unit tests eliminados")).toBeVisible();
  expect(await saved()).toMatchObject({ activity_unit_tests_content: "", is_io_tested: true });
  await request.delete(`${base}/activities/${activity.id}`, { headers });
});

test("doesn't open the editor of an activity whose files didn't load, because saving would erase them", async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const [activity] = await (await request.get(`${base}/activities`, { headers })).json();
  await page.route("**/extractedRPLFile/**", (route) => route.fulfill({ status: 503, body: "{}" }));
  await page.goto(`/courses/${courseId}/activities/${activity.id}/edit`);
  await expect(page.getByRole("button", { name: "Reintentar" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toHaveCount(0);
  await page.unroute("**/extractedRPLFile/**");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeVisible();
});
