import { describe, it, expect, vi } from "vitest";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";

const { page } = vi.hoisted(() => ({ page: { path: "/courses" } }));
vi.mock("next/navigation", () => ({ usePathname: () => page.path }));

// next/script only injects scripts in a Next.js runtime; render a plain element to inspect props.
vi.mock("next/script", () => ({
  default: ({ src, id, children }: { src?: string; id?: string; children?: ReactNode }) => (
    <script data-testid="next-script" data-src={src} id={id}>
      {children}
    </script>
  ),
}));

import GoogleAnalytics from "@/components/GoogleAnalytics";

describe("GoogleAnalytics", () => {
  it("loads nothing without a measurement ID", () => {
    const { container } = render(<GoogleAnalytics />);
    expect(container.querySelectorAll("script")).toHaveLength(0);
  });

  it("doesn't load in a visit that starts from a link with a token", () => {
    page.path = "/user/change-password";
    const { container, rerender } = render(<GoogleAnalytics measurementId="G-ZYKYGWH573" />);
    page.path = "/login"; // where the page goes next, with the token one step back in the history
    rerender(<GoogleAnalytics measurementId="G-ZYKYGWH573" />);
    expect(container.querySelectorAll("script")).toHaveLength(0);
  });

  it("loads gtag.js and configures the given measurement ID", () => {
    const { getAllByTestId } = render(<GoogleAnalytics measurementId="G-ZYKYGWH573" />);
    const [loader, config] = getAllByTestId("next-script");
    expect(loader.dataset.src).toBe("https://www.googletagmanager.com/gtag/js?id=G-ZYKYGWH573");
    expect(config.textContent).toContain(`gtag('config', "G-ZYKYGWH573")`);
  });
});
