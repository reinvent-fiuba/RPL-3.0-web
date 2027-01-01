import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import CoursesPage from "@/app/(private)/courses/page";
import * as coursesService from "@/services/coursesService";
import type { Course } from "@/types";

const { push, state } = vi.hoisted(() => ({
  push: vi.fn(),
  state: { profile: { id: 1, is_admin: false } },
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/lib/state", () => ({ useAppState: () => state }));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false, toggle: vi.fn() }) }));
vi.mock("@/services/coursesService", () => ({ getAll: vi.fn(), getAllByUser: vi.fn(), enroll: vi.fn(), unenroll: vi.fn() }));

const course = (enrolled: boolean, accepted: boolean) =>
  ({ id: 7, name: "Algoritmos I", active: true, enrolled, accepted }) as Course;

async function renderWith(c: Course) {
  vi.mocked(coursesService.getAll).mockResolvedValue([c]);
  vi.mocked(coursesService.getAllByUser).mockResolvedValue(c.enrolled ? [c] : []);
  render(<CoursesPage />);
  return screen.findByText("Algoritmos I");
}

beforeEach(() => {
  vi.clearAllMocks();
  state.profile = { id: 1, is_admin: false };
});

describe("CoursesPage", () => {
  it("does not open a course while the enrollment waits for a teacher", async () => {
    const card = await renderWith(course(true, false));
    expect(screen.getByText("Esperando aprobación")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir" })).not.toBeInTheDocument();
    await userEvent.click(card);
    expect(push).not.toHaveBeenCalled();
  });

  it("shows the enrollment as waiting right after asking for it", async () => {
    vi.mocked(coursesService.enroll).mockResolvedValue({});
    await renderWith(course(false, false));
    await userEvent.click(screen.getByRole("button", { name: "Inscribirse" }));
    const pending = await screen.findByRole("region", { name: "Pendientes de aprobación" });
    expect(within(pending).getByText("Esperando aprobación")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Otros cursos" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Abrir" })).not.toBeInTheDocument();
  });

  it("opens the course once accepted", async () => {
    await renderWith(course(true, true));
    await userEvent.click(screen.getByRole("button", { name: "Abrir" }));
    expect(push).toHaveBeenCalledWith("/courses/7/dashboard");
  });

  it("always opens for admins", async () => {
    state.profile = { id: 1, is_admin: true };
    await renderWith(course(false, false));
    expect(screen.getByRole("button", { name: "Abrir" })).toBeInTheDocument();
  });

  it("leaves a course only after confirming", async () => {
    vi.mocked(coursesService.unenroll).mockResolvedValue({});
    await renderWith(course(true, true));
    await userEvent.click(screen.getByRole("button", { name: /^Salir de / }));
    expect(coursesService.unenroll).not.toHaveBeenCalled();
    await userEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Salir del curso" }));
    expect(coursesService.unenroll).toHaveBeenCalledWith(7);
    expect(await screen.findByText("Inscribirse")).toBeInTheDocument();
  });
});
