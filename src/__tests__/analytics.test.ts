import { describe, it, expect, vi, afterEach } from "vitest";
import { trackEvent } from "@/lib/analytics";

type WindowWithGtag = Window & { gtag?: unknown };

afterEach(() => {
  delete (window as WindowWithGtag).gtag;
});

describe("trackEvent", () => {
  it("sends the event through gtag when the tag is loaded", () => {
    const gtag = vi.fn();
    (window as WindowWithGtag).gtag = gtag;
    trackEvent("submission_sent", { language: "c_std11", test_type: "io" });
    expect(gtag).toHaveBeenCalledWith("event", "submission_sent", { language: "c_std11", test_type: "io" });
  });

  it("does nothing when the tag is not loaded", () => {
    expect(() => trackEvent("login", { method: "password" })).not.toThrow();
  });

  it("never lets an analytics error reach the page", () => {
    (window as WindowWithGtag).gtag = () => { throw new Error("blocked"); };
    expect(() => trackEvent("sign_up", { method: "password" })).not.toThrow();
  });
});
