/**
 * Solver E2E tests — cover the full submission flow:
 *   1. Open an activity in the code editor
 *   2. Click "Entregar"
 *   3. Simulate the runner completing the job, or with E2E_REAL_RUNNER=1 wait for the real one
 *   4. Assert the SSE stream delivers the result and the UI updates
 *
 * Services required: frontend (8088), users API (8000), activities API (8001), MySQL.
 * Runner and RabbitMQ are NOT needed — the test calls the runner-facing Activities
 * API endpoints directly with the runner key to simulate execution.
 */

import { randomBytes } from "node:crypto";
import { test, expect } from "@playwright/test";
import {
  apiLogin,
  injectToken,
  USERS_API,
  ACTIVITIES_API,
  RUNNER_API_KEY,
  type Token,
} from "./helpers/auth";

// ─── Shared setup ─────────────────────────────────────────────────────────────

const REAL_RUNNER = process.env.E2E_REAL_RUNNER === "1";

let token: Token;
let courseId: number;
let activityId: number;

/** Discover the first available course and activity once before the suite. */
test.beforeAll(async ({ request }) => {
  token = await apiLogin(request, "student1", "password123");

  const coursesRes = await request.get(`${USERS_API}/courses`, {
    headers: { Authorization: `${token.tokenType} ${token.accessToken}` },
  });
  expect(coursesRes.ok()).toBeTruthy();
  const courses = await coursesRes.json();
  // /courses lists every course; pick one this student is enrolled in.
  const enrolled = courses.filter((c: { enrolled?: boolean }) => c.enrolled);
  expect(enrolled.length).toBeGreaterThan(0);
  courseId = enrolled[0].id;

  const activitiesRes = await request.get(
    `${ACTIVITIES_API}/courses/${courseId}/activities`,
    { headers: { Authorization: `${token.tokenType} ${token.accessToken}` } },
  );
  expect(activitiesRes.ok()).toBeTruthy();
  const activitiesData = await activitiesRes.json();
  // Activities endpoint may return { activities: [...] } or a flat array
  const activities = Array.isArray(activitiesData)
    ? activitiesData
    : activitiesData.activities ?? [];
  expect(activities.length).toBeGreaterThan(0);
  activityId = activities[0].id;
});

// ─── Tests ────────────────────────────────────────────────────────────────────

test.describe("Solver page", () => {
  test("renders the code editor and Entregar button", async ({ page }) => {
    await injectToken(page, token);
    await page.goto(`/courses/${courseId}/activities/${activityId}`);

    await expect(page.getByRole("button", { name: /entregar/i })).toBeVisible();
    // Code editor area should be present
    // Monaco is downloaded from a CDN on first use, which can be slow on a cold dev server.
    await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });
  });

  test("submitting too much code says so and keeps it in the editor", async ({ page }) => {
    await injectToken(page, token);
    await page.goto(`/courses/${courseId}/activities/${activityId}`);
    const editor = page.locator(".monaco-editor").first();
    await expect(editor).toBeVisible({ timeout: 30_000 });
    await editor.click();
    await page.keyboard.press("Control+End");
    // Random, so that compressing it doesn't make it fit in 64 KB.
    const lines = Array.from({ length: 1500 }, () => "# " + randomBytes(48).toString("base64"));
    // Pasted: typing this much takes the editor more than a minute.
    await page.evaluate((text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      document.activeElement!.dispatchEvent(new ClipboardEvent("paste", { clipboardData, bubbles: true, cancelable: true }));
    }, "\n" + lines.join("\n") + "\n# FIN");
    await expect(editor.getByText("# FIN")).toBeVisible();

    const answer = page.waitForResponse((r) => r.url().endsWith("/submissions") && r.request().method() === "POST");
    await page.getByRole("button", { name: /entregar/i }).click();
    expect((await answer).status()).toBe(413);
    await expect(page.getByRole("alert").filter({ hasText: "El contenido es demasiado grande" })).toBeVisible();
    await expect(editor.getByText("# FIN")).toBeVisible();
  });

  test("submitting code triggers SSE and shows result in Resultados tab", async ({
    page,
    request,
  }) => {
    await injectToken(page, token);
    await page.goto(`/courses/${courseId}/activities/${activityId}`);
    await expect(page.getByRole("button", { name: /entregar/i })).toBeVisible();

    // Capture the submission ID from the POST response
    const [submissionResponse] = await Promise.all([
      page.waitForResponse(
        (r) =>
          r.url().includes("/submissions") &&
          r.request().method() === "POST" &&
          !r.url().includes("/execLog") &&
          !r.url().includes("/status"),
      ),
      page.getByRole("button", { name: /entregar/i }).click(),
    ]);

    expect(submissionResponse.ok()).toBeTruthy();
    const { id: submissionId } = await submissionResponse.json();
    expect(typeof submissionId).toBe("number");

    // Status chip should show processing state immediately
    await expect(
      page.getByText(/en cola|ejecutando|en proceso/i).first(),
    ).toBeVisible();

    // With E2E_REAL_RUNNER=1 the stack's worker and runner run the submission; otherwise the
    // test plays the runner's part through its API.
    if (!REAL_RUNNER) {
      // ── Simulate the runner ──────────────────────────────────────────────────
      const runnerHeaders = {
        Authorization: `Bearer ${RUNNER_API_KEY}`,
        "Content-Type": "application/json",
      };

      // 1. Mark as PROCESSING
      const processingRes = await request.put(
        `${ACTIVITIES_API}/submissions/${submissionId}/status`,
        {
          data: { status: "PROCESSING" },
          headers: runnerHeaders,
        },
      );
      expect(processingRes.ok()).toBeTruthy();

      // 2. Post execution results (triggers SUCCESS status and SSE result event)
      const execLogRes = await request.post(
        `${ACTIVITIES_API}/submissions/${submissionId}/execLog`,
        {
          data: {
            tests_execution_result_status: "OK",
            tests_execution_stage: "test",
            tests_execution_exit_message: "",
            tests_execution_stderr: "",
            tests_execution_stdout: "",
            all_student_only_outputs_from_iotests_runs: [],
          },
          headers: runnerHeaders,
        },
      );
      expect(execLogRes.ok()).toBeTruthy();
    }

    // ── Assert the UI updated ────────────────────────────────────────────────
    // The SSE stream should deliver the result and auto-switch to Resultados tab
    // The starting code may or may not pass, so with the real runner any final state will do.
    const finalState = REAL_RUNNER ? /resuelto|success|error|fall/i : /resuelto|success/i;
    await expect(page.getByText(finalState).first()).toBeVisible({
      timeout: REAL_RUNNER ? 60_000 : 15_000,
    });

    // Resultados tab should now be active (contains test results)
    await expect(page.getByText(/resultados/i).first()).toBeVisible();
  });

  test("a past submission shows its code and can be loaded into the editor", async ({ page }) => {
    await injectToken(page, token);
    await page.goto(`/courses/${courseId}/activities/${activityId}`);
    await expect(page.locator(".monaco-editor").first()).toBeVisible({ timeout: 30_000 });

    // The test above sent one, so there is at least one. The latest opens by itself.
    await page.getByRole("button", { name: /^resultados/i }).click();
    await page.getByRole("button", { name: "Código entregado" }).click();
    await expect(page.locator(".monaco-editor")).toHaveCount(2);
    await page.getByRole("button", { name: "Cargar en el editor" }).click();
    await expect(page.locator(".view-lines").first()).not.toBeEmpty();
  });

  test("submitting while already processing is disabled", async ({ page }) => {
    await injectToken(page, token);
    await page.goto(`/courses/${courseId}/activities/${activityId}`);
    await expect(page.getByRole("button", { name: /entregar/i })).toBeVisible();

    // Hold the result stream: a fast real runner could finish before the checks below.
    let release = () => {};
    const held = new Promise<void>((resolve) => { release = resolve; });
    await page.route("**/submissions/*/stream", async (route) => {
      await held;
      await route.continue();
    });

    // Click submit without simulating the runner — button should go disabled
    await page.getByRole("button", { name: /entregar/i }).click();

    // The student is told it was sent, without opening another tab
    await expect(page.getByRole("status")).toContainText(/entrega enviada|ejecutando las pruebas/i);

    // Until there is a result, the button is disabled
    await expect(page.getByRole("button", { name: /entregar/i })).toBeDisabled({
      timeout: 5_000,
    });
    release();
  });
});
