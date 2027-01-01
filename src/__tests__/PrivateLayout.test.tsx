import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import PrivateLayout from "@/app/(private)/layout";
import * as authService from "@/services/authenticationService";
import { endSession } from "@/lib/session";

const { router, state } = vi.hoisted(() => ({
  router: { replace: vi.fn() },
  state: { hydrated: true, token: {}, profile: null as object | null, permissions: [], set: vi.fn() },
}));

vi.mock("next/navigation", () => ({ usePathname: () => "/courses", useRouter: () => router }));
vi.mock("@/theme/ThemeProvider", () => ({ useThemeMode: () => ({ isDark: false }) }));
vi.mock("@/lib/state", () => ({ useAppState: () => state }));
vi.mock("@/lib/session", () => ({ endSession: vi.fn() }));
vi.mock("@/components/TopBar", () => ({ default: () => null }));
vi.mock("@/services/authenticationService", () => ({ getProfile: vi.fn() }));

beforeEach(() => { vi.clearAllMocks(); });

describe("PrivateLayout, when the profile can't be loaded", () => {
  it("offers to try again instead of logging the person out", async () => {
    vi.mocked(authService.getProfile).mockRejectedValueOnce({ status: 503 }).mockResolvedValueOnce({ id: 1 });
    render(<PrivateLayout>página</PrivateLayout>);
    fireEvent.click(await screen.findByRole("button", { name: "Reintentar" }));
    await waitFor(() => expect(state.set).toHaveBeenCalledWith("profile", { id: 1 }));
    expect(await screen.findByText("página")).toBeInTheDocument();
    expect(endSession).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it("logs out when the account no longer exists", async () => {
    vi.mocked(authService.getProfile).mockRejectedValue({ status: 404 });
    render(<PrivateLayout>página</PrivateLayout>);
    await waitFor(() => expect(endSession).toHaveBeenCalled());
  });
});
