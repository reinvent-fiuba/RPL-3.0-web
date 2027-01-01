import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PendingStudentsButton from "@/components/PendingStudentsButton";
import { useUnsavedChanges } from "@/lib/unsavedChanges";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/" }));
vi.mock("@/services/coursesService", () => ({ getAllStudentsByCourseId: vi.fn(async () => [{ accepted: false }]) }));

function Editing() {
  useUnsavedChanges(true);
  return <PendingStudentsButton courseId={3} color="red" />;
}

describe("PendingStudentsButton", () => {
  it("asks before leaving unsaved changes", async () => {
    const ask = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    render(<Editing />);
    const button = await screen.findByRole("button", { name: "1 alumno espera que lo aceptes" });
    await userEvent.click(button);
    expect(push).not.toHaveBeenCalled();
    await userEvent.click(button);
    expect(push).toHaveBeenCalledWith("/courses/3/students");
    expect(ask).toHaveBeenCalledTimes(2);
  });
});
