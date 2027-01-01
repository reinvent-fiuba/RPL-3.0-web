/** What the student wrote and sent must survive reloads, cut connections and failed requests.
 * They cut or answer some requests themselves; the second one needs the real runner. */
import { test, expect, type APIRequestContext, type Page } from "@playwright/test";
import { apiLogin, injectToken, ACTIVITIES_API, USERS_API } from "./helpers/auth";

let base: string;
let courseId: number;
let activityId: number;
let teacherHeaders: Record<string, string>;

const headersOf = async (request: APIRequestContext, user: string) => {
  const token = await apiLogin(request, user, "password123");
  return { Authorization: `${token.tokenType} ${token.accessToken}` };
};

test.beforeAll(async ({ request }) => {
  teacherHeaders = await headersOf(request, "teacher");
  const courses = await (await request.get(`${USERS_API}/courses`, { headers: teacherHeaders })).json();
  courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;
  base = `${ACTIVITIES_API}/courses/${courseId}`;
  const [category] = await (await request.get(`${base}/activityCategories`, { headers: teacherHeaders })).json();
  const form = new FormData();
  for (const [key, value] of Object.entries({ name: `Trabajo ${Date.now()}`, description: "x", language: "c", points: "1", category_id: String(category.id), compilation_flags: "", active: "true" })) form.set(key, value);
  form.append("starting_files", new File(["int inicial;\n"], "main.c"));
  form.append("starting_files", new File([JSON.stringify({ "main.c": { display: "write_cant_delete" } })], "files_metadata"));
  activityId = (await (await request.post(`${base}/activities`, { headers: teacherHeaders, multipart: form })).json()).id;
});

test.afterAll(async ({ request }) => {
  await request.delete(`${base}/activities/${activityId}`, { headers: teacherHeaders });
});

const code = (page: Page) => page.locator(".monaco-editor .view-lines").first();
const submitButton = (page: Page) => page.getByRole("button", { name: "Entregar" });

async function open(page: Page, request: APIRequestContext, user: string) {
  await injectToken(page, await apiLogin(request, user, "password123"));
  await page.goto(`/courses/${courseId}/activities/${activityId}`);
  await expect(code(page)).not.toBeEmpty({ timeout: 30_000 });
}

async function write(page: Page, text: string) {
  await page.locator(".monaco-editor").first().click();
  await page.keyboard.press("Control+A");
  await page.keyboard.insertText(text);
}

test("unsent code survives a reload and leaving the page, and can be discarded", async ({ page, request }) => {
  await open(page, request, "student2");
  await write(page, "int sin_entregar;");
  await page.reload();
  await expect(page.getByText("Recuperamos el código que no habías entregado.")).toBeVisible({ timeout: 30_000 });
  await expect(code(page)).toContainText("sin_entregar");

  await page.getByRole("button", { name: "Actividades", exact: true }).last().click(); // the first one is in the closed menu
  await expect(page).toHaveURL(/\/activities$/);
  await page.goBack();
  await expect(code(page)).toContainText("sin_entregar", { timeout: 30_000 });

  await page.getByRole("button", { name: "Volver al código inicial" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Reemplazar" }).click();
  await expect(code(page)).toContainText("inicial");
  await page.reload();
  await expect(code(page)).toContainText("inicial", { timeout: 30_000 });
  await expect(page.getByText("Recuperamos el código")).toHaveCount(0);
});

test("a sent submission is followed after a reload and a cut connection, and isn't left as a draft", async ({ page, request }) => {
  test.skip(process.env.E2E_REAL_RUNNER !== "1", "needs the real runner");
  await open(page, request, "student3");
  await write(page, "int main(void) { return 0; }");
  let holding = true;
  let cuts = 0;
  await page.route("**/submissions/*/stream", (route) => {
    if (!holding) return route.continue();
    cuts += 1;
    return cuts % 2 ? route.abort("connectionreset") : route.fulfill({ contentType: "text/event-stream", body: 'event: status\ndata: {"status": "PROCESSING"}\n\n' });
  });
  // Even if a fast runner has already graded it, the page has to ask for the result.
  await page.route("**/activities/*/submissions", async (route) => {
    if (route.request().method() !== "GET" || !holding) return route.continue();
    const answer = await route.fetch();
    const submissions = (await answer.json()).map((s: object) => ({ ...s, submission_status: "ENQUEUED" }));
    return route.fulfill({ response: answer, json: submissions });
  });
  await submitButton(page).click();
  await expect(page.getByRole("status")).toContainText(/entrega enviada|ejecutando/i);
  await expect.poll(() => cuts, { timeout: 15_000 }).toBeGreaterThan(2);

  await page.reload();
  await expect(page.getByRole("status")).toContainText(/entrega enviada|ejecutando/i, { timeout: 30_000 });
  await expect(submitButton(page)).toBeDisabled();
  await expect(page.getByText("Recuperamos el código")).toHaveCount(0);

  holding = false;
  await expect(page.getByRole("button", { name: "Código entregado" })).toBeVisible({ timeout: 60_000 });
  await expect(submitButton(page)).toBeEnabled();

  // The file can't be deleted, but the student's changes count.
  await page.getByRole("button", { name: "Código entregado" }).click();
  await page.getByRole("button", { name: "Cargar en el editor" }).click();
  await expect(code(page)).toContainText("return 0".replace(/ /g, "\u00a0"));
});

test("a submission that was sent isn't reported as failed when the history can't be loaded", async ({ page, request }) => {
  await open(page, request, "student4");
  await page.route("**/activities/*/submissions", (route) =>
    route.request().method() === "GET" ? route.fulfill({ status: 500, json: { detail: "Internal Server Error" } }) : route.continue());
  await page.route("**/submissions/*/stream", (route) => route.abort());
  await submitButton(page).click();
  await expect(page.getByRole("status")).toContainText(/entrega enviada/i);
  await expect(page.getByText("Error al enviar la solución")).toHaveCount(0);
});

test("if the starting files don't load, it says so instead of opening an empty editor", async ({ page, request }) => {
  await injectToken(page, await apiLogin(request, "student4", "password123"));
  await page.route("**/extractedRPLFileForStudent/*", (route) => route.fulfill({ status: 500, json: { detail: "Internal Server Error" } }));
  await page.goto(`/courses/${courseId}/activities/${activityId}`);
  await expect(page.getByText("No pudimos cargar la actividad.")).toBeVisible();
  await expect(submitButton(page)).toHaveCount(0);
  await page.unroute("**/extractedRPLFileForStudent/*");
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(code(page)).toContainText("inicial", { timeout: 30_000 });
});
