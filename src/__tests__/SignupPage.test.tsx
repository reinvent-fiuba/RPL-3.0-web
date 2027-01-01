import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import SignupPage from "@/app/(public)/signup/page";
import * as authService from "@/services/authenticationService";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("next/image", () => ({
  default: ({ priority: _priority, ...props }: React.ImgHTMLAttributes<HTMLImageElement> & { priority?: boolean }) => <img {...props} />,
}));
vi.mock("@/lib/analytics", () => ({ trackEvent: vi.fn() }));
vi.mock("@/services/authenticationService", () => ({ signup: vi.fn() }));
vi.mock("@/components/UniversitySelect", () => ({ default: () => null }));

const mockSignup = vi.mocked(authService.signup);

/** Fills in the form in the order it is shown, and sends it. */
function signUp({ username = "juan_perez-1", password = "12345" } = {}) {
  const { container } = render(<SignupPage />);
  const values = ["Juan", "Pérez", "100000", "juan@example.com", username, password];
  container.querySelectorAll("input").forEach((input, i) => fireEvent.change(input, { target: { value: values[i] } }));
  fireEvent.submit(container.querySelector("form")!);
}

beforeEach(() => {
  mockSignup.mockReset();
  mockSignup.mockResolvedValue(undefined as never);
});

describe("SignupPage", () => {
  it("sends a valid form", async () => {
    signUp();
    await waitFor(() => expect(mockSignup).toHaveBeenCalledWith(expect.objectContaining({ username: "juan_perez-1", password: "12345" })));
    expect(await screen.findByText("¡Cuenta creada!")).toBeInTheDocument();
  });

  it.each(["ab", "juan perez", "ñandu", "x".repeat(51)])("explains which usernames are valid instead of sending %s", async (username) => {
    signUp({ username });
    expect((await screen.findAllByText(/El usuario tiene que tener entre 3 y 50 caracteres/)).length).toBeGreaterThan(0);
    expect(mockSignup).not.toHaveBeenCalled();
  });

  it("says that the password is too short", async () => {
    signUp({ password: "1234" });
    expect((await screen.findAllByText("La contraseña tiene que tener al menos 5 caracteres.")).length).toBeGreaterThan(0);
    expect(mockSignup).not.toHaveBeenCalled();
  });

  it("shows the API's message in Spanish", async () => {
    mockSignup.mockRejectedValue({ status: 400, err: { detail: "Username already exists" } });
    signUp();
    expect((await screen.findAllByText("Ya existe una cuenta con ese usuario.")).length).toBeGreaterThan(0);
  });

  it("does not crash when the API answers with a list of validation errors", async () => {
    mockSignup.mockRejectedValue({ status: 422, err: { detail: [{ type: "value_error", loc: ["body", "email"], msg: "value is not a valid email address", input: "x" }] } });
    signUp();
    expect((await screen.findAllByText("Error al crear la cuenta")).length).toBeGreaterThan(0);
  });
});
