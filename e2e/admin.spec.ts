/**
 * What an admin does: find people, create and clone courses. Also the profile, and leaving a course.
 * Needs the frontend, both APIs and MySQL, with the seed data.
 */
import { test, expect, type APIRequestContext } from "@playwright/test";
import { apiLogin, injectToken, USERS_API, ACTIVITIES_API } from "./helpers/auth";

const headersOf = async (request: APIRequestContext, user: string) => {
  const token = await apiLogin(request, user, "password123");
  return { token, headers: { Authorization: `${token.tokenType} ${token.accessToken}` } };
};
type Course = { id: number; name: string; semester: string; semester_start_date: string; semester_end_date: string };

test("searches users in the server", async ({ page, request }) => {
  await injectToken(page, (await headersOf(request, "admin")).token);
  await page.goto("/users");
  const answer = page.waitForResponse((r) => r.url().includes("/users?query=student5") && r.request().method() === "GET");
  await page.getByRole("searchbox").fill("student5");
  await answer;
  await expect(page.getByRole("cell", { name: "student5@rpl.com" })).toBeVisible();
  await expect(page.getByRole("row")).toHaveCount(2);
});

test("creates a course for someone else, then clones it for another semester", async ({ page, request }) => {
  const admin = await headersOf(request, "admin");
  await injectToken(page, admin.token);
  const name = `Curso ${Date.now()}`;
  const fill = async (semester: string, start: string, end: string) => {
    await page.getByLabel(/cuatrimestre/i).fill(semester);
    await page.getByLabel("Fecha de inicio").fill(start);
    await page.getByLabel("Fecha de fin").fill(end);
  };
  const chooseTeacher = async () => {
    await page.getByLabel("Responsable del curso").fill("teacher");
    await page.getByRole("option", { name: /\(teacher\)/ }).click();
  };

  await page.goto("/courses/create");
  await page.getByLabel("Nombre del curso").fill(name);
  await page.getByLabel("Código de materia").fill("9999");
  await fill("2027-1", "2027-03-01", "2027-07-15");
  await chooseTeacher();
  await page.getByRole("button", { name: "Crear curso" }).click();
  await page.waitForURL("**/courses");

  const teacher = await headersOf(request, "teacher");
  const all = async (): Promise<Course[]> => (await (await request.get(`${USERS_API}/courses`, { headers: admin.headers })).json()).filter((c: Course) => c.name === name);
  const [original] = await all();
  const permissions = await request.get(`${USERS_API}/courses/${original.id}/permissions`, { headers: teacher.headers });
  expect(await permissions.json()).toContain("course_edit");
  await request.post(`${ACTIVITIES_API}/courses/${original.id}/activityCategories`, { headers: teacher.headers, data: { name: "Punteros", description: "" } });

  // The admin is not in that course, and can still copy it.
  await page.goto("/courses/clone");
  await page.getByLabel("Curso a copiar").selectOption(String(original.id));
  await expect(page.getByLabel("Nombre del curso")).toHaveValue(name);
  await fill("2027-2", "2027-08-10", "2027-12-10");
  await chooseTeacher();
  await page.getByRole("button", { name: "Clonar curso" }).click();
  await page.waitForURL("**/courses");
  const copy = (await all()).find((c) => c.id !== original.id)!;
  expect(copy).toMatchObject({ semester: "2027-2", semester_start_date: "2027-08-10", semester_end_date: "2027-12-10" });
  const categories = await (await request.get(`${ACTIVITIES_API}/courses/${copy.id}/activityCategories`, { headers: teacher.headers })).json();
  expect(categories.map((c: { name: string }) => c.name)).toEqual(["Punteros"]);

  // A student asks to join, the teacher is told and accepts, and the student leaves.
  const student = await headersOf(request, "student7");
  await request.post(`${USERS_API}/courses/${copy.id}/enroll`, { headers: student.headers });
  const teacherPage = await page.context().browser()!.newPage();
  await injectToken(teacherPage, teacher.token);
  await teacherPage.goto(`/courses/${copy.id}/activities`);
  const notice = teacherPage.getByRole("button", { name: "1 alumno espera que lo aceptes" });
  await notice.click();
  await teacherPage.waitForURL("**/students");
  await teacherPage.getByRole("button", { name: "Aceptar" }).click();
  await expect(notice).toHaveCount(0);

  const studentPage = await page.context().browser()!.newPage();
  await injectToken(studentPage, student.token);
  await studentPage.goto("/courses");
  const leave = studentPage.getByRole("button", { name: `Salir de ${name} (2027-2)` });
  await leave.click();
  await studentPage.getByRole("dialog").getByRole("button", { name: "Salir del curso" }).click();
  await expect(studentPage.getByRole("dialog")).toHaveCount(0);
  await expect(leave).toHaveCount(0);
  await expect(async () => {
    const mine = await (await request.get(`${USERS_API}/courses`, { headers: student.headers })).json();
    expect(mine.find((c: { id: number }) => c.id === copy.id).enrolled).toBe(false);
  }).toPass({ timeout: 10_000 });
  await teacherPage.close();
  await studentPage.close();
});

test("chooses university and degree from the lists", async ({ page, request }) => {
  await injectToken(page, (await headersOf(request, "student8")).token);
  await page.goto("/profile");
  await page.getByLabel("Universidad").selectOption("FIUBA");
  await page.getByLabel("Carrera").selectOption("Ingeniería Electrónica");
  await page.getByRole("button", { name: "Guardar cambios" }).click();
  await expect(page.getByText("Guardado")).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Carrera")).toHaveValue("Ingeniería Electrónica");
});

test("keeps the addresses used in emails and by the old app", async ({ request }) => {
  const goesTo = async (path: string) => (await request.get(path, { maxRedirects: 0 })).headers().location;
  expect(await goesTo("/course/1")).toMatch(/\/courses\/1\/activities$/);
  expect(await goesTo("/courses/1")).toMatch(/\/courses\/1\/activities$/);
  expect(await goesTo("/forgotPassword")).toMatch(/\/forgot-password$/);
  expect(await goesTo("/user/validateEmail?token=abc")).toMatch(/\/user\/validate-email\?token=abc$/);
  expect(await goesTo("/user/changePassword?token=abc")).toMatch(/\/user\/change-password\?token=abc$/);
});

test("the person in charge edits the course, changes a role and rejects a request", async ({ page, request }) => {
  const admin = await headersOf(request, "admin");
  const teacher = await headersOf(request, "teacher");
  const users = await (await request.get(`${USERS_API}/users?query=teacher`, { headers: admin.headers })).json();
  const course: Course = await (await request.post(`${USERS_API}/courses`, {
    headers: admin.headers,
    data: {
      name: `Editable ${Date.now()}`, university: "FIUBA", subject_id: "1", semester: "2027-1", semester_start_date: "2027-03-01",
      semester_end_date: "2027-07-01", course_admin_user_id: users.find((u: { username: string }) => u.username === "teacher").id,
    },
  })).json();
  for (const name of ["student4", "student5"]) {
    await request.post(`${USERS_API}/courses/${course.id}/enroll`, { headers: (await headersOf(request, name)).headers });
  }
  await injectToken(page, teacher.token);

  await page.goto(`/courses/${course.id}/students`);
  await page.getByRole("row", { name: /student 5/i }).getByRole("button", { name: "Rechazar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Rechazar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0); // it hides the page from the checks below
  await expect(page.getByRole("row", { name: /student 5/i })).toHaveCount(0);
  await page.getByRole("row", { name: /student 4/i }).getByRole("button", { name: "Aceptar" }).click();
  await page.getByRole("row", { name: /student 4/i }).getByRole("combobox").selectOption({ label: "Docente" });
  await page.getByRole("dialog").getByRole("button", { name: "Hacer docente" }).click();
  await expect(async () => {
    const people = await (await request.get(`${USERS_API}/courses/${course.id}/users`, { headers: teacher.headers })).json();
    expect(people.map((p: { username: string; role: string; accepted: boolean }) => [p.username, p.role, p.accepted]).sort()).toEqual([
      ["student4", "course_admin", true], ["teacher", "course_admin", true],
    ]);
  }).toPass();

  await page.goto(`/courses/${course.id}/edit`);
  await page.getByLabel("Descripción").fill("Punteros y memoria");
  await page.getByRole("button", { name: /guardar/i }).click();
  await expect(page.getByText("Guardado")).toBeVisible();
  const saved = await (await request.get(`${USERS_API}/courses/${course.id}`, { headers: teacher.headers })).json();
  expect(saved.description).toBe("Punteros y memoria");
});
