/**
 * That a teacher doesn't lose what they write in an activity. Needs the frontend, both APIs and MySQL,
 * with the seed data.
 */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { apiLogin, injectToken, USERS_API, ACTIVITIES_API } from "./helpers/auth";

let courseId: number;
let activityId: number;
let name: string;

async function openEditor(page: Page, request: APIRequestContext) {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
  courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const categories = await (await request.get(`${base}/activityCategories`, { headers })).json();
  name = `Trabajo ${Date.now()}`;
  const created = await request.post(`${base}/activities`, {
    headers,
    multipart: {
      name, description: "Enunciado", language: "c", points: "5", category_id: String(categories[0].id), compilation_flags: "-Wall", active: "true",
      starting_files: { name: "main.c", mimeType: "text/plain", buffer: Buffer.from("int main(void) { return 0; }\n") },
    },
  });
  activityId = (await created.json()).id;
  await injectToken(page, teacher);
  // Through the list, so that there is a page to go back to.
  await page.goto(`/courses/${courseId}/activities`);
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await expect(page.getByLabel("Flags de compilación")).toHaveValue("-Wall");
}

test("asks before leaving with unsaved changes, also with the browser's back button", async ({ page, request }) => {
  await openEditor(page, request);
  const list = new RegExp(`/courses/${courseId}/activities$`);
  const editor = new RegExp(`/activities/${activityId}/edit$`);
  const statement = page.getByPlaceholder(/^Enunciado del problema/);
  const questions: string[] = [];
  let answer = false;
  page.on("dialog", async (dialog) => { questions.push(dialog.message()); await (answer ? dialog.accept() : dialog.dismiss()); });

  await statement.fill("Enunciado nuevo");
  await page.evaluate(() => window.history.back());
  await expect.poll(() => questions.length).toBe(1);
  await expect(page).toHaveURL(editor);
  await expect(statement).toHaveValue("Enunciado nuevo");
  await page.getByRole("button", { name: "Actividades", exact: true }).last().click();
  await expect.poll(() => questions.length).toBe(2);
  await expect(statement).toHaveValue("Enunciado nuevo");

  // Asked again the second time, and leaves when the answer is yes.
  answer = true;
  await page.evaluate(() => window.history.back());
  await expect(page).toHaveURL(list);
  await expect(page.getByRole("button", { name: `Editar ${name}` })).toBeVisible();
  expect(questions).toHaveLength(3);

  // With nothing to save, it doesn't ask.
  await page.getByRole("button", { name: `Editar ${name}` }).click();
  await expect(statement).toHaveValue("Enunciado");
  await page.goBack();
  await expect(page).toHaveURL(list);
  expect(questions).toHaveLength(3);
});

test("saves what was emptied, and the test that was typed", async ({ page, request }) => {
  await openEditor(page, request);
  await page.getByLabel("Flags de compilación").fill("");
  await page.getByPlaceholder(/^Enunciado del problema/).fill("");
  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await page.getByText("Entrada/Salida", { exact: true }).click();
  await page.getByPlaceholder("ej. test1").fill("escrito");
  await page.getByPlaceholder("stdout…").fill("hola");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByRole("cell", { name: "escrito", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Guardado" })).toBeVisible();

  await page.reload();
  await expect(page.getByRole("button", { name: "Guardar cambios" })).toBeVisible();
  await expect(page.getByLabel("Flags de compilación")).toHaveValue("");
  await expect(page.getByPlaceholder(/^Enunciado del problema/)).toHaveValue("");
});

test("doesn't open another activity when the name is taken", async ({ page, request }) => {
  await openEditor(page, request);
  await page.goto(`/courses/${courseId}/activity/create`);
  await page.getByText("Nueva actividad", { exact: true }).click();
  await page.getByPlaceholder("Nombre de la actividad").fill(name);
  const statement = page.getByPlaceholder(/^Enunciado del problema/);
  await statement.fill("Otro enunciado");
  const headers = { Authorization: `Bearer ${JSON.parse(await page.evaluate(() => localStorage.getItem("rpl_token")!)).accessToken}` };
  const activity = await (await request.get(`${ACTIVITIES_API}/courses/${courseId}/activities/${activityId}`, { headers })).json();
  await page.getByLabel("Categoría").selectOption(String(activity.category_id));
  await page.getByRole("button", { name: "Crear actividad" }).click();
  await expect(page.getByText("Ya hay una actividad con ese nombre en esa categoría.")).toBeVisible();
  await expect(statement).toHaveValue("Otro enunciado");
});

test("saves new unit tests from any tab, and a big image fits next to the statement", async ({ page, request }) => {
  await openEditor(page, request);
  const wide = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='3000' height='30'/%3E";
  await page.route("**/wide.svg", (route) => route.fulfill({ contentType: "image/svg+xml", body: decodeURIComponent(wide.split(",")[1]) }));
  await page.getByPlaceholder(/^Enunciado del problema/).fill("![ancha](/wide.svg)");
  const image = page.getByRole("img", { name: "ancha" });
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(3000);
  expect(await image.evaluate((img) => img.clientWidth <= img.parentElement!.clientWidth)).toBe(true);

  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await page.getByText("Entrada/Salida", { exact: true }).click();
  // With a test of the other kind, the activity is graded with them until the unit tests are saved.
  await page.getByPlaceholder("ej. test1").fill("uno");
  await page.getByRole("button", { name: "Agregar test" }).click();
  await expect(page.getByText(/^Se corrige con Entrada\/Salida/)).toBeVisible();
  await page.getByText("Unit Tests", { exact: true }).click();
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A"); // Desktop Chrome is emulated as Windows, on any computer
  await page.keyboard.insertText("// escritos");
  await page.getByText("Entrada/Salida", { exact: true }).click();
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await page.getByRole("button", { name: "Guardar y usarlos" }).click();
  await expect(page.getByText(/Ahora la actividad se corrige con Unit Tests/)).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Tests y corrección" }).click();
  await expect(page.getByText("// escritos")).toBeVisible();
});
