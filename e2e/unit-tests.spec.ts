/**
 * Unit-tested activities in each language, all through the screen: the teacher creates the activity and
 * writes the tests, and a student sends a wrong and a right solution. Needs the real runner (E2E_REAL_RUNNER=1).
 */
import { test, expect, type Page } from "@playwright/test";
import { apiLogin, injectToken, ACTIVITIES_API, USERS_API } from "./helpers/auth";

test.skip(process.env.E2E_REAL_RUNNER !== "1", "needs the real runner");

const LANGUAGES = [
  {
    language: "python_3.10", startsWith: "assignment_main.py", file: "assignment_main.py",
    tests: "import unittest\nimport assignment_main\n\nclass TestMethods(unittest.TestCase):\n    def test_suma(self):\n        self.assertEqual(assignment_main.suma(2, 3), 5)",
    wrong: "def suma(a, b):\n    return a - b", right: "def suma(a, b):\n    return a + b",
  },
  {
    language: "go_1.19", startsWith: "main.go", file: "main.go",
    tests: 'package main\n\nimport (\n\t"testing"\n\t"github.com/stretchr/testify/assert"\n)\n\nfunc TestSuma(t *testing.T) {\n\tassert.Equal(t, 5, suma(2, 3))\n}',
    wrong: "package main\n\nfunc suma(a, b int) int { return a - b }\n\nfunc main() {}",
    right: "package main\n\nfunc suma(a, b int) int { return a + b }\n\nfunc main() {}",
  },
  {
    language: "rust_1.88.0", startsWith: "main.rs", file: "lib.rs",
    tests: "use student_package::*;\n\n#[test]\nfn test_suma() {\n    assert_eq!(suma(2, 3), 5);\n}",
    wrong: "pub fn suma(a: i64, b: i64) -> i64 { a - b }", right: "pub fn suma(a: i64, b: i64) -> i64 { a + b }",
  },
];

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

for (const { language, startsWith, file, tests, wrong, right } of LANGUAGES) {
  test(`grades ${language} with unit tests`, async ({ page, browser, request }) => {
    test.setTimeout(120_000);
    const teacher = await apiLogin(request, "teacher", "password123");
    const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
    const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
    const courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;

    await injectToken(page, teacher);
    await page.goto(`/courses/${courseId}/activity/create`);
    await page.getByText("Nueva actividad", { exact: true }).click();
    await page.getByPlaceholder("Nombre de la actividad").fill(`Unit ${language} ${Date.now()}`);
    await page.getByLabel("Categoría").selectOption({ index: 1 });
    await page.locator("select").nth(1).selectOption(language);
    await page.getByRole("button", { name: "Código inicial" }).click();
    await expect(page.getByRole("tab")).toHaveText([startsWith]);
    await page.getByRole("button", { name: "Crear actividad" }).click();
    await page.waitForURL("**/edit");
    const activityId = Number(page.url().match(/activities\/(\d+)/)![1]);

    await page.getByRole("button", { name: "Tests y corrección" }).click();
    await page.getByText("Unit Tests", { exact: true }).click();
    // Rust's tests can only reach lib.rs.
    if (file !== startsWith) await page.getByRole("button", { name: `Renombrar ${startsWith} a ${file}` }).click();
    await expect(page.getByText("Sin él, ninguna entrega va a compilar")).toHaveCount(0);
    await write(page, tests);
    await page.getByRole("button", { name: "Guardar cambios" }).click();
    await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
    const activityUrl = `${ACTIVITIES_API}/courses/${courseId}/activities/${activityId}`;
    const saved = await (await request.get(activityUrl, { headers })).json();
    // The editor may indent the last line again.
    const words = (code: string) => code.split(/\s+/);
    expect(words(saved.activity_unit_tests_content)).toEqual(words(tests));

    const student = await (await browser.newContext({ baseURL: "http://localhost:8088" })).newPage();
    await injectToken(student, await apiLogin(request, "student1", "password123"));
    await student.goto(`/courses/${courseId}/activities/${activityId}`);
    await expect(student.getByRole("tab")).toHaveText([file]);
    await write(student, wrong);
    await student.getByRole("button", { name: "Entregar" }).click();
    await expect(student.getByText("Fallado").first()).toBeVisible({ timeout: 60_000 });
    await write(student, right);
    await student.getByRole("button", { name: "Entregar" }).click();
    await expect(student.getByRole("button", { name: "Marcar como solución definitiva" })).toBeVisible({ timeout: 60_000 });
    await student.context().close();
    await request.delete(activityUrl, { headers });
  });
}

test("a Python program runs even if the teacher left out assignment_main.py", async ({ page, request }) => {
  test.setTimeout(80_000);
  const [teacher, student] = await Promise.all([apiLogin(request, "teacher", "password123"), apiLogin(request, "student1", "password123")]);
  const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
  const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
  const activities = `${ACTIVITIES_API}/courses/${courses.find((c: { enrolled?: boolean }) => c.enrolled).id}/activities`;
  const [category] = await (await request.get(activities.replace(/activities$/, "activityCategories"), { headers })).json();
  const activity = await (await request.post(activities, {
    headers,
    multipart: {
      name: `Sin main ${Date.now()}`, description: "x", language: "python", points: "5", category_id: String(category.id), compilation_flags: "", active: "true",
      starting_files: { name: "util.py", mimeType: "text/plain", buffer: Buffer.from("def doble(n):\n    return n * 2\n") },
    },
  })).json();
  const io = await request.post(`${activities}/${activity.id}/iotests`, { headers, data: { name: "tres", test_in: "", test_out: "6" } });
  expect(io.ok()).toBeTruthy();

  await injectToken(page, student);
  await page.goto(`/courses/${activity.course_id}/activities/${activity.id}`);
  await expect(page.getByRole("tab")).toHaveText(["assignment_main.py", "util.py"]);
  await write(page, "import util; print(util.doble(3))");
  await page.getByRole("button", { name: "Entregar" }).click();
  await expect(page.getByRole("button", { name: "Marcar como solución definitiva" })).toBeVisible({ timeout: 60_000 });
  await request.delete(`${activities}/${activity.id}`, { headers });
});

for (const [language, code] of [
  ["python_3.10", "def hola_mundo(): return True"],
  ["rust_1.88.0", "pub fn foo_no_repetido() -> i32 { 1 }\npub fn bar_no_repetido() -> i32 { 2 }"],
]) {
  test(`the sample tests for ${language} run as they come`, async ({ page, request }) => {
    test.setTimeout(80_000);
    const teacher = await apiLogin(request, "teacher", "password123");
    const headers = { Authorization: `${teacher.tokenType} ${teacher.accessToken}` };
    const courses = await (await request.get(`${USERS_API}/courses`, { headers })).json();
    const courseId = courses.find((c: { enrolled?: boolean }) => c.enrolled).id;
    await injectToken(page, teacher);
    await page.goto(`/courses/${courseId}/activity/create`);
    await page.getByText("Nueva actividad", { exact: true }).click();
    await page.getByPlaceholder("Nombre de la actividad").fill(`Muestra ${language} ${Date.now()}`);
    await page.getByLabel("Categoría").selectOption({ index: 1 });
    await page.locator("select").nth(1).selectOption(language);
    await page.getByRole("button", { name: "Crear actividad" }).click();
    await page.waitForURL("**/edit");
    const activityId = Number(page.url().match(/activities\/(\d+)/)![1]);
    await page.getByRole("button", { name: "Tests y corrección" }).click();
    await page.getByText("Unit Tests", { exact: true }).click();
    if (language.startsWith("rust")) {
      await page.getByRole("button", { name: "Renombrar main.rs a lib.rs" }).click();
      await page.getByRole("button", { name: "Guardar cambios" }).click();
      await expect(page.getByText("Guardado", { exact: true })).toBeVisible();
    }
    await page.getByRole("button", { name: "Guardar unit tests" }).click();
    await expect(page.getByText("Unit tests guardados")).toBeVisible();

    await page.goto(`/courses/${courseId}/activities/${activityId}`);
    await write(page, code);
    await page.getByRole("button", { name: "Entregar" }).click();
    await expect(page.getByRole("button", { name: "Marcar como solución definitiva" })).toBeVisible({ timeout: 60_000 });
    await request.delete(`${ACTIVITIES_API}/courses/${courseId}/activities/${activityId}`, { headers });
  });
}
