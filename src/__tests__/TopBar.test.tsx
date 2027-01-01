import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import TopBar from "@/components/TopBar";
import * as submissionsService from "@/services/submissionsService";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/courses",
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));

vi.mock("@/theme/ThemeProvider", () => ({
  useThemeMode: () => ({ isDark: false, toggle: vi.fn() }),
}));

vi.mock("@/services/submissionsService", () => ({
  reprocessAll: vi.fn(),
}));

const mockReprocessAll = vi.mocked(submissionsService.reprocessAll);

function makeState(isAdmin: boolean) {
  return {
    token: "tok",
    profile: { name: "Ada", surname: "L", is_admin: isAdmin },
    course: null,
    permissions: [],
    hydrated: true,
    set: vi.fn(),
  } as unknown as ReturnType<typeof useAppState>;
}

beforeEach(() => {
  mockReprocessAll.mockReset();
});

vi.mock("@/lib/state", () => ({
  useAppState: vi.fn(),
}));

import { useAppState } from "@/lib/state";
const mockUseAppState = vi.mocked(useAppState);

describe("TopBar — user menu", () => {
  it("can be opened with the keyboard", async () => {
    mockUseAppState.mockReturnValue(makeState(false) as ReturnType<typeof useAppState>);
    const user = userEvent.setup();
    render(<TopBar />);
    const button = screen.getByRole("button", { name: "Menú de usuario" });
    while (document.activeElement !== button) {
      await user.tab();
      if (document.activeElement === document.body) throw new Error("Tab never reaches the user menu");
    }
    await user.keyboard("{Enter}");
    expect(await screen.findByRole("menuitem", { name: "Cerrar sesión" })).toBeInTheDocument();
  });
});

describe("TopBar — reprocess button", () => {
  it("is NOT visible for non-admin users", () => {
    mockUseAppState.mockReturnValue(makeState(false) as ReturnType<typeof useAppState>);
    render(<TopBar />);
    expect(screen.queryByLabelText("Reenviar entregas trabadas")).toBeNull();
  });

  it("is visible for admin users", () => {
    mockUseAppState.mockReturnValue(makeState(true) as ReturnType<typeof useAppState>);
    render(<TopBar />);
    expect(screen.getByLabelText("Reenviar entregas trabadas")).toBeTruthy();
  });

  it("calls reprocessAll when clicked", async () => {
    mockUseAppState.mockReturnValue(makeState(true) as ReturnType<typeof useAppState>);
    mockReprocessAll.mockResolvedValue([{ id: 1 }, { id: 2 }] as ReturnType<typeof mockReprocessAll> extends Promise<infer T> ? T : never);
    render(<TopBar />);

    fireEvent.click(screen.getByLabelText("Reenviar entregas trabadas"));

    await waitFor(() => expect(mockReprocessAll).toHaveBeenCalledOnce());
  });

  it("shows a success snackbar with the count after reprocessing", async () => {
    mockUseAppState.mockReturnValue(makeState(true) as ReturnType<typeof useAppState>);
    mockReprocessAll.mockResolvedValue([{ id: 1 }, { id: 2 }] as ReturnType<typeof mockReprocessAll> extends Promise<infer T> ? T : never);
    render(<TopBar />);

    fireEvent.click(screen.getByLabelText("Reenviar entregas trabadas"));

    await waitFor(() => screen.getByText("Se reenviaron 2 entregas"));
  });
});
