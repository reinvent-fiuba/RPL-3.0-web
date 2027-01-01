import { it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import StudentsPage from "@/app/(private)/courses/[courseId]/students/page";
import ActivitiesPage from "@/app/(private)/courses/[courseId]/activities/page";
import SubmissionStatsTable from "@/components/SubmissionStatsTable";
import * as coursesService from "@/services/coursesService";
import * as activitiesService from "@/services/activitiesService";
import * as statsService from "@/services/statsService";

vi.mock("next/navigation", () => ({ useParams: () => ({ courseId: "7" }), useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false }) }));
vi.mock("@/lib/state", () => ({ useAppState: () => ({ permissions: ["user_manage", "activity_manage"] }) }));
vi.mock("@/services/coursesService", () => ({ getAllStudentsAndTeachersByCourseId: vi.fn(), changeStudentRole: vi.fn() }));
vi.mock("@/services/activitiesService", () => ({ getAll: vi.fn(), getCategories: vi.fn() }));
vi.mock("@/services/statsService", () => ({ getSubmissionStatsByStudent: vi.fn(), getSubmissionStatsByActivity: vi.fn() }));

const student = { id: 3, name: "Ana", surname: "Paz", username: "ana", email: "a@example.com", student_id: "1", role: "student", accepted: true };

beforeEach(() => { vi.clearAllMocks(); });

it("asks before changing a role", async () => {
  vi.mocked(coursesService.getAllStudentsAndTeachersByCourseId).mockResolvedValue([student] as never);
  const user = userEvent.setup();
  render(<StudentsPage />);
  const role = await screen.findByLabelText("Rol de Ana Paz");
  await user.selectOptions(role, "course_admin");
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Cancelar" }));
  expect(coursesService.changeStudentRole).not.toHaveBeenCalled();
  expect(role).toHaveValue("student");
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  await user.selectOptions(role, "course_admin");
  await user.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Hacer docente" }));
  await waitFor(() => expect(coursesService.changeStudentRole).toHaveBeenCalledWith(7, 3, "course_admin"));
});

it("doesn't show a list that didn't load as an empty one", async () => {
  vi.mocked(coursesService.getAllStudentsAndTeachersByCourseId).mockRejectedValueOnce({ status: 500 }).mockResolvedValue([student] as never);
  const user = userEvent.setup();
  render(<StudentsPage />);
  expect(await screen.findByText(/No se pudo cargar/)).toBeInTheDocument();
  expect(screen.queryByText("No hay miembros aún")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Reintentar" }));
  expect(await screen.findByText("Ana Paz")).toBeInTheDocument();
});

it("sorts categories and activities by name", async () => {
  const activity = (id: number, name: string, category_id: number) => ({ id, name, category_id, points: 1, language: "c", active: true, description: "", submission_status: "" });
  vi.mocked(activitiesService.getCategories).mockResolvedValue([{ id: 1, name: "Guía 10" }, { id: 2, name: "Guía 2" }]);
  vi.mocked(activitiesService.getAll).mockResolvedValue([activity(1, "Zeta", 2), activity(2, "Alfa", 2), activity(3, "Beta", 1)] as never);
  const { container } = render(<ActivitiesPage />);
  await screen.findByText("Zeta");
  const text = container.textContent!;
  const places = ["Guía 2", "Alfa", "Zeta", "Guía 10", "Beta"].map((name) => text.indexOf(name));
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

it("forgets the chosen activity when the table changes to activities, where it can't be seen", async () => {
  vi.mocked(activitiesService.getCategories).mockResolvedValue([]);
  vi.mocked(activitiesService.getAll).mockResolvedValue([{ id: 4, name: "Suma", active: true }] as never);
  vi.mocked(statsService.getSubmissionStatsByStudent).mockResolvedValue([]);
  vi.mocked(statsService.getSubmissionStatsByActivity).mockResolvedValue([]);
  const user = userEvent.setup();
  render(<SubmissionStatsTable courseId={7} />);
  await screen.findByRole("option", { name: "Suma" });
  await user.selectOptions(screen.getByLabelText("Actividad"), "4");
  await user.selectOptions(screen.getByLabelText("Ver por"), "activity");
  await waitFor(() => expect(statsService.getSubmissionStatsByActivity).toHaveBeenLastCalledWith(7, { date: undefined, categoryId: undefined, activityId: undefined }));
});
