import { afterEach, describe, expect, it, vi } from "vitest";
import { readDraft, removeDraft, saveDraft } from "@/utils/drafts";

const DAY = 24 * 60 * 60 * 1000;

afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); localStorage.clear(); });

describe("drafts", () => {
  it("keeps one per user and activity", () => {
    expect(saveDraft(1, 7, { "main.c": "a" })).toBe(true);
    saveDraft(2, 7, { "main.c": "b" });
    expect(readDraft(1, 7)).toEqual({ "main.c": "a" });
    expect(readDraft(2, 7)).toEqual({ "main.c": "b" });
    expect(readDraft(1, 8)).toBeNull();
    removeDraft(1, 7);
    expect(readDraft(1, 7)).toBeNull();
    expect(readDraft(2, 7)).not.toBeNull();
  });

  it("deletes the old and the damaged ones, and nothing else", () => {
    vi.useFakeTimers({ now: 100 * DAY });
    saveDraft(1, 7, { "main.c": "old" });
    localStorage.setItem("rpl_draft:1:9", "{");
    localStorage.setItem("rpl_token", "x");
    vi.setSystemTime(170 * DAY);
    saveDraft(1, 8, { "main.c": "new" });
    expect(readDraft(1, 8)).toEqual({ "main.c": "new" });
    expect(Object.keys(localStorage).sort()).toEqual(["rpl_draft:1:8", "rpl_token"]);
  });

  it("says when the browser has no space for it", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("", "QuotaExceededError"); });
    expect(saveDraft(1, 7, { "main.c": "a" })).toBe(false);
  });
});
