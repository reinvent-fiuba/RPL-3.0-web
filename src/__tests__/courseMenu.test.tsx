import { it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import SideBar from "@/components/SideBar";
import DashboardPage from "@/app/(private)/courses/[courseId]/dashboard/page";
import * as statsService from "@/services/statsService";

const state = vi.hoisted(() => ({
  course: { name: "Algoritmos I", semester: "2026-2C" } as object | null,
  permissions: ["activity_manage", "user_manage"],
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ courseId: "7" }),
  usePathname: () => "/courses/7/dashboard",
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams("tab=insights"),
}));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false }) }));
vi.mock("@/lib/state", () => ({ useAppState: () => state }));
vi.mock("@/services/statsService", () => ({ getSubmissionStatsByStudent: vi.fn(), getSubmissionStatsByActivity: vi.fn() }));

it("says in the menu which course it is about", () => {
  const { rerender } = render(<SideBar open />);
  expect(screen.getByRole("navigation", { name: "Menú del curso" })).toHaveTextContent("Algoritmos I2026-2C");
  // While the course loads, or when it can't be seen.
  state.course = null;
  rerender(<SideBar open permissions={[]} />);
  expect(screen.queryByText("Algoritmos I")).toBeNull();
  expect(screen.getByRole("button", { name: "Actividades" })).toBeInTheDocument();
});

it("links each student at risk to their page, from the tab in the address", async () => {
  vi.mocked(statsService.getSubmissionStatsByActivity).mockResolvedValue([]);
  vi.mocked(statsService.getSubmissionStatsByStudent).mockResolvedValue([
    { id: 3, name: "Ana", surname: "Paz", total_submissions: 2, successful_submissions: 0 },
    { id: 4, name: "Luis", surname: "Gil", total_submissions: 2, successful_submissions: 1 },
  ] as never);
  render(<DashboardPage />);
  expect(await screen.findByRole("link", { name: /Ana Paz/ })).toHaveAttribute("href", "/courses/7/students/3");
  expect(screen.queryByText("Luis Gil")).toBeNull();
});
