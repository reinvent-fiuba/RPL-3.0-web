import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import CourseLayout from "@/app/(private)/courses/[courseId]/layout";
import * as coursesService from "@/services/coursesService";

const { router, state } = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  state: { profile: { id: 1, is_admin: false }, set: vi.fn() },
}));

vi.mock("next/navigation", () => ({ useParams: () => ({ courseId: "7" }), useRouter: () => router }));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false }) }));
vi.mock("@/lib/state", () => ({ useAppState: () => state }));
vi.mock("@/services/coursesService", () => ({ get: vi.fn(), getPermissions: vi.fn() }));

const settled = () => new Promise((r) => setTimeout(r, 20));

beforeEach(() => {
  vi.clearAllMocks();
  state.profile = { id: 1, is_admin: false };
  vi.mocked(coursesService.get).mockRejectedValue({ status: 403 });
});

describe("CourseLayout", () => {
  it("goes back to the course list when the API refuses the course", async () => {
    vi.mocked(coursesService.getPermissions).mockRejectedValue({ status: 403 });
    render(<CourseLayout>x</CourseLayout>);
    await waitFor(() => expect(router.replace).toHaveBeenCalledWith("/courses"));
  });

  it("stays when the request fails for another reason", async () => {
    vi.mocked(coursesService.getPermissions).mockRejectedValue({ status: 503 });
    render(<CourseLayout>x</CourseLayout>);
    await settled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("lets admins look at a course they are not in", async () => {
    state.profile = { id: 1, is_admin: true };
    vi.mocked(coursesService.getPermissions).mockRejectedValue({ status: 403 });
    render(<CourseLayout>x</CourseLayout>);
    await settled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("forgets the previous course and waits for this one before showing anything", async () => {
    vi.mocked(coursesService.get).mockResolvedValue({ id: 7 } as never);
    let answer = (_: string[]) => {};
    vi.mocked(coursesService.getPermissions).mockReturnValue(new Promise((r) => { answer = r; }));
    render(<CourseLayout>contenido</CourseLayout>);
    await settled();
    expect(state.set).toHaveBeenCalledWith("course", null);
    expect(state.set).toHaveBeenCalledWith("permissions", null);
    expect(screen.queryByText("contenido")).toBeNull();
    answer(["activity_view"]);
    expect(await screen.findByText("contenido")).toBeInTheDocument();
    expect(state.set).toHaveBeenLastCalledWith("permissions", ["activity_view"]);
  });

  it("says that the course didn't load, and tries again", async () => {
    vi.mocked(coursesService.get).mockResolvedValue({ id: 7 } as never);
    vi.mocked(coursesService.getPermissions).mockRejectedValueOnce({ status: 503 }).mockResolvedValue([]);
    render(<CourseLayout>contenido</CourseLayout>);
    (await screen.findByRole("button", { name: "Reintentar" })).click();
    expect(await screen.findByText("contenido")).toBeInTheDocument();
  });
});
