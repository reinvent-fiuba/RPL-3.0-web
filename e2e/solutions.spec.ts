/**
 * Definitive solutions: a student marks theirs and then reads the others'.
 * Same services as solver.spec.ts.
 */
import { test, expect, APIRequestContext } from "@playwright/test";
import { apiLogin, injectToken, USERS_API, ACTIVITIES_API, RUNNER_API_KEY, type Token } from "./helpers/auth";

const REAL_RUNNER = process.env.E2E_REAL_RUNNER === "1";
const bearer = (t: Token) => ({ Authorization: `${t.tokenType} ${t.accessToken}` });

const solution = (author: string) =>
  `#include <stdio.h>\n// ${author}\nint main(void) {\n    puts("hola");\n    return 0;\n}\n`;

let courseId: number;
let activityId: number;
let activityName: string;

/** Sends a solution and waits until it is graded as successful. */
async function solve(request: APIRequestContext, token: Token, author: string): Promise<number> {
  const url = `${ACTIVITIES_API}/courses/${courseId}/activities/${activityId}/submissions`;
  const sent = await request.post(url, {
    headers: bearer(token),
    multipart: { submission_files: { name: "main.c", mimeType: "text/plain", buffer: Buffer.from(solution(author)) } },
  });
  expect(sent.ok(), await sent.text()).toBeTruthy();
  const { id } = await sent.json();
  if (!REAL_RUNNER) {
    const headers = { Authorization: `Bearer ${RUNNER_API_KEY}` };
    await request.put(`${ACTIVITIES_API}/submissions/${id}/status`, { data: { status: "PROCESSING" }, headers });
    await request.post(`${ACTIVITIES_API}/submissions/${id}/execLog`, {
      headers,
      data: {
        tests_execution_result_status: "OK", tests_execution_stage: "COMPLETE", tests_execution_exit_message: "",
        tests_execution_stderr: "", tests_execution_stdout: "", all_student_only_outputs_from_iotests_runs: ["hola"],
      },
    });
  }
  await expect
    .poll(async () => {
      const all = await (await request.get(url, { headers: bearer(token) })).json();
      return all.find((s: { id: number }) => s.id === id)?.submission_status;
    }, { timeout: 60_000 })
    .toBe("SUCCESS");
  return id;
}

test("a student marks a definitive solution and then sees the others'", async ({ page, request }) => {
  test.setTimeout(120_000);
  const [teacher, ana, beto] = await Promise.all(
    ["teacher", "student1", "student2"].map((u) => apiLogin(request, u, "password123")),
  );
  const courses = await (await request.get(`${USERS_API}/courses`, { headers: bearer(ana) })).json();
  courseId = courses.find((c: { enrolled?: boolean; accepted?: boolean }) => c.enrolled && c.accepted).id;
  const base = `${ACTIVITIES_API}/courses/${courseId}`;
  const [category] = await (await request.get(`${base}/activityCategories`, { headers: bearer(teacher) })).json();

  activityName = `Definitivas ${Date.now()}`;
  const created = await request.post(`${base}/activities`, {
    headers: bearer(teacher),
    multipart: {
      name: activityName, description: "Imprimí **hola**", language: "c", points: "5", category_id: String(category.id),
      compilation_flags: "", active: "true",
      starting_files: { name: "main.c", mimeType: "text/plain", buffer: Buffer.from("int main(void) { return 0; }\n") },
    },
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  activityId = (await created.json()).id;
  const ioTest = await request.post(`${base}/activities/${activityId}/iotests`, {
    headers: bearer(teacher), data: { name: "saluda", test_in: "", test_out: "hola" },
  });
  expect(ioTest.ok(), await ioTest.text()).toBeTruthy();

  const betosId = await solve(request, beto, "beto");
  await request.put(`${base}/activities/${activityId}/submissions/${betosId}/final`, { headers: bearer(beto) });
  await solve(request, ana, "ana");

  await injectToken(page, ana);
  await page.goto(`/courses/${courseId}/activities/${activityId}/definitives`);
  await expect(page.locator("main").getByRole("alert")).toContainText("primero marcá la tuya");
  await page.getByRole("button", { name: "Volver a la actividad" }).click();

  const others = page.getByRole("button", { name: "Ver otras soluciones" });
  await expect(others).toBeDisabled();
  await page.getByRole("button", { name: /^resultados/i }).click();
  await page.getByRole("button", { name: "Marcar como solución definitiva" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Marcar como definitiva" }).click();
  await expect(page.getByText("★ Solución definitiva")).toBeVisible();

  await others.click();
  await expect(page.getByRole("navigation", { name: "Soluciones" }).getByRole("button")).toHaveCount(2);
  const code = page.locator(".view-lines");
  // Beto marked first, and still Ana sees her own first.
  await expect(page.getByRole("navigation", { name: "Soluciones" }).getByRole("button").first()).toHaveText("Mi solución");
  await expect(code).toContainText("ana", { timeout: 30_000 });
  await page.getByRole("button", { name: "Solución 1" }).click();
  await expect(code).toContainText("beto");
});
