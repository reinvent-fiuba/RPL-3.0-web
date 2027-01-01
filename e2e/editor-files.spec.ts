/** Several files in the student's editor: none may end up with another one's content. */
import { test, expect, type Page } from "@playwright/test";
import { apiLogin, injectToken, ACTIVITIES_API, USERS_API } from "./helpers/auth";

const HEADER = "// encabezado del docente";

async function write(page: Page, code: string) {
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A"); // Desktop Chrome is emulated as Windows, on any computer
  await page.keyboard.insertText(code);
}

test("changing files, undoing and loading a past submission keep each file's code", async ({ page, request }) => {
  const teacher = await apiLogin(request, "teacher", "password123");
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
  const courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const [category] = await (await request.get(`${base}/activityCategories`, { headers })).json();
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: `Archivos ${Date.now()}`, description: "x", language: "c", points: "1", category_id: String(category.id), compilation_flags: "", active: "true" })) form.set(key, value);
  form.append("starting_files", new File(["int main(void) { return 0; }\n"], "main.c"));
  form.append("starting_files", new File([`${HEADER}\n`], "api.h"));
  form.append("starting_files", new File(["// auxiliar\n"], "aux.c"));
  form.append("starting_files", new File([JSON.stringify({ "main.c": { display: "read_write" }, "api.h": { display: "read" }, "aux.c": { display: "read_write" } })], "files_metadata"));
  const activity = await (await request.post(`${base}/activities`, { headers, multipart: form })).json();

  await injectToken(page, await apiLogin(request, "student1", "password123"));
  await page.goto(`/courses/${courseId}/activities/${activity.id}`);
  const code = page.locator(".monaco-editor .view-lines").first();
  const open = (name: string) => page.getByRole("tab", { name }).first().click(); // the sent code can be open below
  await expect(code).toContainText("main", { timeout: 30_000 });

  await write(page, "int mi_solucion;");
  await open("api.h");
  await expect(code).toContainText("encabezado");
  await open("aux.c");
  await expect(code).toContainText("auxiliar");
  await write(page, "int mi_auxiliar;");
  for (let i = 0; i < 5; i++) await page.keyboard.press("Control+Z");
  await expect(code).toContainText("auxiliar");
  await expect(code).not.toContainText("encabezado");
  await write(page, "int mi_auxiliar;");
  await open("api.h");
  await open("main.c");
  await expect(code).toContainText("mi_solucion");

  const sent = page.waitForResponse((r) => r.url().endsWith("/submissions") && r.request().method() === "POST");
  await page.getByRole("button", { name: "Entregar" }).click();
  expect((await sent).ok()).toBe(true);
  const student = await apiLogin(request, "student1", "password123");
  const theirs = { Authorization: `${student.tokenType} ${student.accessToken}` };
  const [submission] = await (await request.get(`${base}/activities/${activity.id}/submissions`, { headers: theirs })).json();
  const files = await (await request.get(`${base}/extractedRPLFileForStudent/${submission.submission_rplfile_id}`, { headers: theirs })).json();
  expect(files).toMatchObject({ "main.c": "int mi_solucion;", "aux.c": "int mi_auxiliar;", "api.h": `${HEADER}\n` });

  // Loading a past submission with the read-only file open.
  await page.reload();
  await expect(code).toContainText("return 0", { timeout: 30_000 });
  await open("api.h");
  await expect(code).toContainText("encabezado");
  await page.getByRole("button", { name: /^resultados/i }).click();
  await page.getByRole("button", { name: "Código entregado" }).click();
  await page.getByRole("button", { name: "Cargar en el editor" }).click();
  await open("main.c");
  await expect(code).toContainText("mi_solucion");
  await open("aux.c");
  await expect(code).toContainText("mi_auxiliar");
  await request.delete(`${base}/activities/${activity.id}`, { headers });
});
