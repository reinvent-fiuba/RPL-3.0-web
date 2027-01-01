import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { request } from "@/lib/request";

const jsonResponse = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("request on 401", () => {
  const replace = vi.fn();
  const originalLocation = window.location;

  beforeEach(() => {
    localStorage.clear();
    Object.defineProperty(window, "location", { configurable: true, value: { href: "/somewhere", replace } });
    replace.mockReset();
  });

  afterEach(() => {
    Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
    vi.unstubAllGlobals();
  });

  it("without a token, rejects with the API error and does not redirect (wrong password)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { detail: "Invalid credentials" })));

    await expect(request({ url: "/auth/login", method: "POST", body: "{}" })).rejects.toEqual({
      status: 401,
      err: { detail: "Invalid credentials" },
    });
    expect(replace).not.toHaveBeenCalled();
    expect(localStorage.getItem("sessionExpired")).toBeNull();
  });

  it("with a token, clears it and sends the user to log in again", async () => {
    localStorage.setItem("rpl_token", JSON.stringify({ tokenType: "Bearer", accessToken: "old" }));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(jsonResponse(401, { detail: "Token expired" })));

    await expect(request({ url: "/courses", method: "GET" })).rejects.toMatchObject({ status: 401 });
    expect(replace).toHaveBeenCalledWith("/login");
    expect(localStorage.getItem("rpl_token")).toBeNull();
    expect(localStorage.getItem("sessionExpired")).toBe("true");
  });

  it("accepts an empty 204 answer labelled as JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 204, headers: { "content-type": "application/json" } })));
    await expect(request({ url: "http://x/y", method: "DELETE" })).resolves.toBeUndefined();
  });
});
