import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const KEY = "rpl_token";
/** A token like the API's; `n` tells apart two of the same user. */
const tokenOf = (user: number, n = 1) => ({
  tokenType: "Bearer",
  accessToken: `h.${btoa(JSON.stringify({ sub: String(user), exp: n })).replace(/=+$/, "")}.s`,
});
const store = (token: object | null) =>
  token ? localStorage.setItem(KEY, JSON.stringify(token)) : localStorage.removeItem(KEY);

let session: typeof import("@/lib/session");
const replace = vi.fn();
const originalLocation = window.location;

/** A page that has just been loaded. */
async function openTab() {
  vi.resetModules();
  session = await import("@/lib/session");
}

beforeEach(async () => {
  localStorage.clear();
  replace.mockReset();
  Object.defineProperty(window, "location", { configurable: true, value: { replace } });
  await openTab();
});

afterEach(() => {
  Object.defineProperty(window, "location", { configurable: true, value: originalLocation });
});

describe("session", () => {
  it("uses the stored token when the page opens", () => {
    store(tokenOf(1));
    expect(session.currentToken()).toEqual(tokenOf(1));
    expect(replace).not.toHaveBeenCalled();
  });

  it("ignores a stored token that can't be read", () => {
    localStorage.setItem(KEY, "{broken");
    expect(session.currentToken()).toBeNull();
  });

  it("doesn't use the token of someone else who logged in from another tab, and reloads once", () => {
    session.startSession(tokenOf(1));
    store(tokenOf(2));
    expect(session.currentToken()).toBeNull();
    expect(session.currentToken()).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/");
  });

  it("stops being logged in when another tab logs out", () => {
    session.startSession(tokenOf(1));
    store(null);
    expect(session.currentToken()).toBeNull();
    expect(replace).toHaveBeenCalledWith("/");
  });

  it("asks to leave only once when someone else logs in after the log out", () => {
    session.startSession(tokenOf(1));
    store(null);
    session.currentToken();
    store(tokenOf(2));
    expect(session.currentToken()).toBeNull();
    expect(replace).toHaveBeenCalledOnce();
  });

  it("goes on when the same person logs in again from another tab", () => {
    const onToken = vi.fn();
    const stop = session.watchSession(onToken);
    session.startSession(tokenOf(1));
    store(null);
    session.currentToken();
    replace.mockReset();
    store(tokenOf(1, 2));
    window.dispatchEvent(new Event("storage"));
    expect(session.currentToken()).toEqual(tokenOf(1, 2));
    expect(onToken).toHaveBeenCalledWith(tokenOf(1, 2));
    expect(replace).not.toHaveBeenCalled();
    stop();
  });

  it("a tab without a session takes the one that starts in another", () => {
    expect(session.currentToken()).toBeNull();
    store(tokenOf(2));
    expect(session.currentToken()).toEqual(tokenOf(2));
  });

  it("logging out forgets the token and doesn't say where the person was", () => {
    session.startSession(tokenOf(1));
    session.endSession();
    expect(localStorage.getItem(KEY)).toBeNull();
    expect(localStorage.getItem("sessionExpired")).toBeNull();
    expect(replace).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it("leaves a page that the back button shows after logging out", () => {
    const stop = session.watchSession(() => {});
    session.startSession(tokenOf(1));
    session.endSession();
    replace.mockReset();
    window.dispatchEvent(Object.assign(new Event("pageshow"), { persisted: true }));
    expect(replace).toHaveBeenCalledWith("/");
    stop();
  });
});
