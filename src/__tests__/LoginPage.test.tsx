import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import LoginPage from "@/app/(public)/login/page";
import * as authService from "@/services/authenticationService";
import { trackEvent } from "@/lib/analytics";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => ({ get: () => null }),
}));

vi.mock("next/image", () => ({
  default: (props: React.ImgHTMLAttributes<HTMLImageElement>) => <img {...props} />,
}));

vi.mock("@/lib/state", () => ({
  useAppState: () => ({ set: vi.fn(), token: null, profile: null, course: null, permissions: null }),
}));

vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));

vi.mock("@/services/authenticationService", () => ({
  login: vi.fn(),
  getProfile: vi.fn(),
  resendEmailToken: vi.fn(),
}));

const mockLogin = vi.mocked(authService.login);
const mockGetProfile = vi.mocked(authService.getProfile);

beforeEach(() => {
  mockLogin.mockReset();
  mockGetProfile.mockReset();
  vi.mocked(trackEvent).mockReset();
  localStorage.clear();
});

describe("LoginPage", () => {
  it("renders labelled username and password fields", () => {
    render(<LoginPage />);
    expect(screen.getByLabelText(/usuario/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/contraseña/i)).toBeInTheDocument();
  });

  it("calls authService.login with the entered credentials", async () => {
    mockLogin.mockResolvedValue({ access_token: "tok", token_type: "Bearer" } as never);
    mockGetProfile.mockResolvedValue({ id: 1, name: "Admin" } as never);

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "admin123" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith({ username: "admin", password: "admin123" }));
  });

  it("shows an error message on failed login", async () => {
    mockLogin.mockRejectedValue({ status: 401, err: { detail: "Invalid credentials" } });

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));

    await waitFor(() => expect(screen.getByText("Usuario o contraseña incorrectos")).toBeInTheDocument());
  });

  it("shows email-not-validated warning when API returns that detail", async () => {
    mockLogin.mockRejectedValue({ status: 401, err: { detail: "Email not validated" } });

    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "admin123" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));

    await waitFor(() => expect(screen.getByText(/validar tu correo/i)).toBeInTheDocument());
  });

  it("confirms that the validation email was sent again", async () => {
    mockLogin.mockRejectedValue({ status: 401, err: { detail: "Email not validated" } });
    vi.mocked(authService.resendEmailToken).mockResolvedValue({} as never);
    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "admin123" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Reenviar" }));
    expect(await screen.findByText(/te enviamos otro correo/i)).toBeInTheDocument();
    expect(authService.resendEmailToken).toHaveBeenCalledWith("admin");
  });

  it("says the same for an unknown user as for a wrong password", async () => {
    mockLogin.mockRejectedValue({ status: 404, err: { detail: "User not found" } });
    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "nadie" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "admin123" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));
    expect(await screen.findByText("Usuario o contraseña incorrectos")).toBeInTheDocument();
  });

  it("shows session expired notice when localStorage flag is set", () => {
    localStorage.setItem("sessionExpired", "true");
    render(<LoginPage />);
    expect(screen.getByText(/tu sesión expiró/i)).toBeInTheDocument();
  });

  it("records a login event only after a successful login", async () => {
    mockLogin.mockRejectedValueOnce({ status: 401, err: { detail: "Invalid credentials" } });
    render(<LoginPage />);
    fireEvent.change(screen.getByLabelText(/usuario/i), { target: { value: "admin" } });
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "wrong" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));
    await waitFor(() => expect(screen.getByText("Usuario o contraseña incorrectos")).toBeInTheDocument());
    expect(trackEvent).not.toHaveBeenCalled();

    mockLogin.mockResolvedValueOnce({ access_token: "tok", token_type: "Bearer" } as never);
    mockGetProfile.mockResolvedValueOnce({ id: 1, name: "Admin" } as never);
    fireEvent.change(screen.getByLabelText(/contraseña/i), { target: { value: "admin123" } });
    fireEvent.click(screen.getByRole("button", { name: /ingresar/i }));
    await waitFor(() => expect(trackEvent).toHaveBeenCalledWith("login", { method: "password" }));
  });
});
