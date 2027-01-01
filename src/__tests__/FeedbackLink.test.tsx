import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import FeedbackLink from "@/components/FeedbackLink";
import { feedbackFormUrl } from "@/utils/feedbackForm";

vi.mock("next/navigation", () => ({ usePathname: () => "/courses/1" }));
vi.mock("@/lib/state", () => ({ useAppState: () => ({ profile: { username: "ada" } }) }));

const FORM = "https://docs.google.com/forms/d/e/abc/viewform?usp=pp_url&entry.1=";

describe("feedbackFormUrl", () => {
  it("fills in the page and user, however Google wrote the braces", () => {
    const expected = `${FORM}%2Fcourses%2F1&entry.2=ada`;
    expect(feedbackFormUrl(`${FORM}{page}&entry.2={user}`, "/courses/1", "ada")).toBe(expected);
    expect(feedbackFormUrl(`${FORM}%7Bpage%7D&entry.2=%7Buser%7D`, "/courses/1", "ada")).toBe(expected);
  });

  it("leaves the user empty before logging in", () => {
    expect(feedbackFormUrl(`${FORM}{page}&entry.2={user}`, "/login")).toBe(`${FORM}%2Flogin&entry.2=`);
  });
});

describe("FeedbackLink", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("opens the form in a new tab with the username, which isn't in the link that Analytics sees", () => {
    const open = vi.spyOn(window, "open").mockReturnValue(null);
    vi.stubEnv("NEXT_PUBLIC_FEEDBACK_FORM_URL", `${FORM}{page}&entry.2={user}`);
    render(<FeedbackLink>Comentarios</FeedbackLink>);
    const link = screen.getByRole("link", { name: "Comentarios" });
    expect(link).toHaveAttribute("href", `${FORM}%2Fcourses%2F1&entry.2=`);
    expect(link).toHaveAttribute("target", "_blank");
    fireEvent.click(link);
    expect(open).toHaveBeenCalledWith(`${FORM}%2Fcourses%2F1&entry.2=ada`, "_blank", expect.stringContaining("noopener"));
  });

  it("is hidden while the form is not configured", () => {
    vi.stubEnv("NEXT_PUBLIC_FEEDBACK_FORM_URL", "");
    render(<FeedbackLink>Comentarios</FeedbackLink>);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
