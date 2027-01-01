import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ActivityEditor from "@/components/ActivityEditor";
import { mayLeave } from "@/lib/unsavedChanges";
import * as activitiesService from "@/services/activitiesService";
import * as testsService from "@/services/activityTestsService";
import type { Activity } from "@/types";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false }) }));
vi.mock("@/components/MonacoEditor", () => ({
  default: ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
    <textarea aria-label="código" value={value} onChange={(e) => onChange(e.target.value)} />
  ),
}));
vi.mock("@/services/activitiesService", () => ({ getCategories: vi.fn(), get: vi.fn(), edit: vi.fn(), getStartingFiles: vi.fn() }));
vi.mock("@/services/activityTestsService", () => ({
  createIOTest: vi.fn(), editIOTest: vi.fn(), deleteIOTest: vi.fn(),
  createUnitTests: vi.fn(), updateUnitTests: vi.fn(), deleteUnitTests: vi.fn(),
}));

const base = {
  id: 9, name: "Suma", description: "Sumá", language: "c", points: 5, active: true, category_id: 1,
  compilation_flags: "-Wall", is_io_tested: true, starting_rplfile_id: 3, activity_unit_tests_content: "",
  activity_io_tests: [{ id: 1, name: "uno", test_in: "1", test_out: "1" }],
} as unknown as Activity;

async function open(activity: Partial<Activity> = {}, files: Record<string, string> = { "main.c": "int main;" }) {
  const loaded = { ...base, ...activity } as Activity;
  vi.mocked(activitiesService.get).mockResolvedValue(loaded);
  vi.mocked(activitiesService.edit).mockResolvedValue(loaded);
  vi.mocked(testsService.updateUnitTests).mockResolvedValue(loaded);
  vi.mocked(activitiesService.getStartingFiles).mockResolvedValue(files);
  const user = userEvent.setup();
  render(<ActivityEditor courseId={1} activityId={9} />);
  await screen.findByRole("button", { name: "Guardar cambios" });
  return user;
}
const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: "Guardar cambios" }));
const sent = () => vi.mocked(activitiesService.edit).mock.calls[0];

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(activitiesService.getCategories).mockResolvedValue([{ id: 1, name: "Guía" }]);
});

describe("ActivityEditor", () => {
  it("saves an emptied statement and emptied flags", async () => {
    const user = await open();
    await user.clear(screen.getByLabelText("Flags de compilación"));
    await user.clear(screen.getByPlaceholderText(/^Enunciado del problema/));
    await save(user);
    await waitFor(() => expect(sent()[2]).toMatchObject({ description: "", compilation_flags: "" }));
  });

  it("shows and keeps the language of an old activity that RPL no longer runs", async () => {
    const user = await open({ language: "java" }, { "Main.java": "class Main {}" });
    expect(screen.getByLabelText("Lenguaje")).toHaveValue("java");
    expect(screen.getByRole("option", { name: "java (sin soporte)" })).toBeInTheDocument();
    await user.clear(screen.getByLabelText("Puntos"));
    await user.type(screen.getByLabelText("Puntos"), "7");
    await save(user);
    await waitFor(() => expect(sent()[2]).toMatchObject({ language: "java", points: 7 }));
  });

  it("saves the test that was typed and not added", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.type(screen.getByPlaceholderText("ej. test1"), "dos");
    await user.type(screen.getByPlaceholderText("stdin…"), "2");
    await save(user);
    await waitFor(() => expect(testsService.createIOTest).toHaveBeenCalledWith(1, 9, { name: "dos", test_in: "2", test_out: "" }));
    await waitFor(() => expect(sent()).toBeDefined());
  });

  it("asks for the name of a typed test before saving anything", async () => {
    const user = await open();
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.type(screen.getByPlaceholderText("stdin…"), "2");
    await save(user);
    expect(await screen.findByText(/le falta el nombre/)).toBeInTheDocument();
    expect(activitiesService.edit).not.toHaveBeenCalled();
  });

  it("doesn't save emptied unit tests", async () => {
    const user = await open({ is_io_tested: false, activity_unit_tests_content: "test" });
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.clear(screen.getByLabelText("código"));
    await save(user);
    expect(await screen.findByText(/quedaron vacíos/)).toBeInTheDocument();
    expect(testsService.updateUnitTests).not.toHaveBeenCalled();
  });

  it("says when the saved unit tests are not the ones that grade", async () => {
    const user = await open({ activity_unit_tests_content: "test" });
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.click(screen.getByText("Unit Tests"));
    await user.click(screen.getByRole("button", { name: "Guardar unit tests" }));
    expect(await screen.findByText(/se sigue corrigiendo con Entrada\/Salida/)).toBeInTheDocument();
  });

  const SWITCH = "¿Corregir con los unit tests nuevos?";

  it("saves new unit tests with the rest, also when the other tests are on screen, if the teacher agrees to grade with them", async () => {
    const user = await open();
    vi.mocked(testsService.createUnitTests).mockResolvedValue({ ...base, is_io_tested: false, activity_unit_tests_content: "nuevos" } as Activity);
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.click(screen.getByText("Unit Tests"));
    await user.clear(screen.getByLabelText("código"));
    await user.type(screen.getByLabelText("código"), "nuevos");
    await user.click(screen.getByText("Entrada/Salida"));
    await save(user);
    await user.click(within(await screen.findByRole("dialog", { name: SWITCH })).getByRole("button", { name: "Cancelar" }));
    expect(activitiesService.edit).not.toHaveBeenCalled();
    expect(testsService.createUnitTests).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await save(user);
    await user.click(await screen.findByRole("button", { name: "Guardar y usarlos" }));
    await waitFor(() => expect(testsService.createUnitTests).toHaveBeenCalledWith(1, 9, "nuevos"));
    expect(await screen.findByText(/Ahora la actividad se corrige con Unit Tests/)).toBeInTheDocument();
  });

  it("doesn't ask when the activity has no other tests", async () => {
    const user = await open({ activity_io_tests: [] });
    vi.mocked(testsService.createUnitTests).mockResolvedValue({ ...base, is_io_tested: false } as Activity);
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.click(screen.getByText("Unit Tests"));
    await user.type(screen.getByLabelText("código"), "x");
    await save(user);
    await waitFor(() => expect(testsService.createUnitTests).toHaveBeenCalledOnce());
  });

  it("doesn't say that the grading changed when only a test was edited", async () => {
    const user = await open({ is_io_tested: false, activity_unit_tests_content: "test" });
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.click(screen.getByText("Entrada/Salida"));
    await user.click(screen.getByRole("button", { name: "Editar uno" }));
    await user.type(screen.getByPlaceholderText("stdin…"), "2");
    await save(user);
    await waitFor(() => expect(sent()).toBeDefined());
    expect(testsService.editIOTest).toHaveBeenCalledOnce();
    expect(screen.queryByText(/Ahora/)).not.toBeInTheDocument();
  });

  it("doesn't create unit tests from the template nobody touched", async () => {
    const user = await open();
    await save(user);
    await waitFor(() => expect(sent()).toBeDefined());
    expect(testsService.createUnitTests).not.toHaveBeenCalled();
  });

  it("saves the unit tests once after a double click", async () => {
    const user = await open({ is_io_tested: false });
    vi.mocked(testsService.createUnitTests).mockReturnValue(new Promise(() => {}));
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.dblClick(screen.getByRole("button", { name: "Guardar unit tests" }));
    expect(testsService.createUnitTests).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Guardar unit tests" })).toBeDisabled();
  });

  it("warns that without tests every submission passes", async () => {
    const user = await open({ is_io_tested: false, activity_unit_tests_content: "test", activity_io_tests: [] });
    await user.click(screen.getByRole("button", { name: "Tests y corrección" }));
    await user.click(screen.getByRole("button", { name: "Eliminar unit tests" }));
    expect(within(await screen.findByRole("dialog")).getByText(/queda sin tests: se aprueba toda entrega/)).toBeInTheDocument();
  });

  it("keeps both files when a new language gives them the same name, and drops the deleted ones", async () => {
    const files = {
      "main.c": "a", "assignment_main.c": "b", "viejo.c": "",
      files_metadata: JSON.stringify({ "main.c": { display: "read" }, "viejo.c": { display: "read_write" } }),
    };
    const user = await open({}, files);
    await user.selectOptions(screen.getByDisplayValue("C (std11)"), "python_3.10");
    await user.click(screen.getByRole("button", { name: "Código inicial" }));
    await user.click(screen.getByTitle("Eliminar viejo.py"));
    await save(user);
    await waitFor(() => expect(sent()).toBeDefined());
    const { files_metadata, ...code } = sent()[3]!;
    expect(code).toEqual({ "assignment_main.py": "a", "assignment_main_2.py": "b" });
    expect(JSON.parse(files_metadata)).toEqual({ "assignment_main.py": { display: "read" }, "assignment_main_2.py": { display: "read_write" } });
  });

  it("renames a file with its permission", async () => {
    const user = await open({}, { "main.c": "a", "util.c": "b", files_metadata: JSON.stringify({ "main.c": { display: "hidden" } }) });
    await user.click(screen.getByRole("button", { name: "Código inicial" }));
    await user.click(screen.getByRole("button", { name: "Renombrar main.c" }));
    const input = screen.getByPlaceholderText("Nombre del archivo");
    await user.clear(input);
    await user.type(input, "util.c{Enter}");
    expect(screen.getByText("Ya hay un archivo con ese nombre")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "Makefile{Enter}");
    await save(user);
    await waitFor(() => expect(sent()).toBeDefined());
    const { files_metadata, ...code } = sent()[3]!;
    expect(Object.entries(code)).toEqual([["Makefile", "a"], ["util.c", "b"]]);
    expect(JSON.parse(files_metadata).Makefile).toEqual({ display: "hidden" });
  });

  it("asks before leaving only while there is something to save", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = await open();
    expect(mayLeave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    await user.type(screen.getByLabelText("Flags de compilación"), " -g");
    expect(mayLeave()).toBe(false);
    await save(user);
    await screen.findByText("Guardado");
    expect(mayLeave()).toBe(true);
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});
