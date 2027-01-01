import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import EditCoursePage from "@/app/(private)/courses/[courseId]/edit/page";
import * as coursesService from "@/services/coursesService";
import type { Course } from "@/types";

vi.mock("next/navigation", () => ({
  useParams: () => ({ courseId: "7" }),
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock("@/theme/ThemeProvider", () => ({
  useThemeMode: () => ({ isDark: false, toggle: vi.fn() }),
}));

const setState = vi.hoisted(() => vi.fn());
vi.mock("@/lib/state", () => ({ useAppState: () => ({ set: setState }) }));

vi.mock("@/services/coursesService", () => ({
  get: vi.fn(),
  edit: vi.fn(),
}));

vi.mock("@/services/authenticationService", () => ({
  getUniversities: vi.fn(async () => [{ id: 1, name: "FIUBA", degrees: [] }, { id: 2, name: "UTN", degrees: [] }]),
}));

const mockGet = vi.mocked(coursesService.get);
const mockEdit = vi.mocked(coursesService.edit);

const course: Course = {
  id: 7,
  name: "Algoritmos I",
  university: "FIUBA",
  subject_id: "TB021",
  description: "Curso de prueba",
  active: true,
  deleted: false,
  semester: "2026-2C",
  semester_start_date: "2026-08-10",
  semester_end_date: "2026-12-05",
  img_uri: "",
  date_created: "2026-01-01",
  last_updated: "2026-01-01",
};

beforeEach(() => {
  vi.clearAllMocks();
  mockGet.mockResolvedValue(course);
  mockEdit.mockImplementation(async (_id, data) => ({ ...course, ...data }));
});

async function renderPage() {
  const user = userEvent.setup();
  render(<EditCoursePage />);
  await screen.findByLabelText(/^nombre/i);
  return user;
}

describe("EditCoursePage", () => {
  it("changes the name in the course menu when it is saved", async () => {
    const user = await renderPage();
    const name = screen.getByLabelText(/^nombre/i);
    await user.clear(name);
    await user.type(name, "Algoritmos II");
    await user.click(screen.getByRole("button", { name: /guardar/i }));
    await waitFor(() => expect(setState).toHaveBeenCalledWith("course", expect.objectContaining({ name: "Algoritmos II" })));
  });

  it("sends every field the API requires, not only the edited ones", async () => {
    const user = await renderPage();
    await user.clear(screen.getByLabelText(/^nombre/i));
    await user.type(screen.getByLabelText(/^nombre/i), "Algoritmos II");
    await user.click(screen.getByRole("button", { name: /guardar cambios/i }));

    await waitFor(() => expect(mockEdit).toHaveBeenCalledTimes(1));
    expect(mockEdit).toHaveBeenCalledWith(7, {
      name: "Algoritmos II",
      university: "FIUBA",
      subject_id: "TB021",
      description: "Curso de prueba",
      semester: "2026-2C",
      semester_start_date: "2026-08-10",
      semester_end_date: "2026-12-05",
      img_uri: "",
      active: true,
      deleted: false,
    });
  });

  it("asks before marking the course finished and sends active=false once confirmed", async () => {
    const user = await renderPage();
    await user.click(screen.getByLabelText(/curso terminado/i));
    const dialog = await screen.findByRole("dialog", { name: /confirmar curso terminado/i });
    await user.click(within(dialog).getByRole("button", { name: /confirmar/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(screen.getByLabelText(/curso terminado/i)).toBeChecked();
    await user.click(screen.getByRole("button", { name: /guardar cambios/i }));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(7, expect.objectContaining({ active: false, deleted: false })));
  });

  it("leaves the course unmarked when the deletion warning is cancelled", async () => {
    const user = await renderPage();
    await user.click(screen.getByLabelText(/marcar para eliminar/i));
    const dialog = await screen.findByRole("dialog", { name: /marcar para eliminar/i });
    expect(within(dialog).getByText(/no podrá ser recuperado/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: /cancelar/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    expect(screen.getByLabelText(/marcar para eliminar/i)).not.toBeChecked();
    expect(mockEdit).not.toHaveBeenCalled();
  });

  it("marks the course for deletion once confirmed", async () => {
    const user = await renderPage();
    await user.click(screen.getByLabelText(/marcar para eliminar/i));
    const dialog = await screen.findByRole("dialog", { name: /marcar para eliminar/i });
    await user.click(within(dialog).getByRole("button", { name: /marcar para eliminar/i }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: /guardar cambios/i }));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(7, expect.objectContaining({ deleted: true, active: true })));
  });

  it("turns a switch off without asking", async () => {
    mockGet.mockResolvedValue({ ...course, active: false });
    const user = await renderPage();
    expect(screen.getByLabelText(/curso terminado/i)).toBeChecked();
    await user.click(screen.getByLabelText(/curso terminado/i));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByLabelText(/curso terminado/i)).not.toBeChecked();
  });

  it("changes the university", async () => {
    const user = await renderPage();
    await screen.findByRole("option", { name: "UTN" });
    await user.selectOptions(screen.getByLabelText(/^universidad/i), "UTN");
    await user.click(screen.getByRole("button", { name: /guardar cambios/i }));
    await waitFor(() => expect(mockEdit).toHaveBeenCalledWith(7, expect.objectContaining({ university: "UTN" })));
  });

  it("doesn't offer an empty form when the course doesn't load", async () => {
    mockGet.mockRejectedValueOnce({ status: 503 });
    const user = userEvent.setup();
    render(<EditCoursePage />);
    await user.click(await screen.findByRole("button", { name: "Reintentar" }));
    expect(await screen.findByLabelText(/^nombre/i)).toHaveValue("Algoritmos I");
  });
});
