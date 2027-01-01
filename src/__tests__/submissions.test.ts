import { describe, it, expect } from "vitest";
import { filesFromSubmission, isStillWaiting, newestFirst, withSubmission } from "@/utils/submissions";
import type { SubmissionResult } from "@/types";

const sub = (id: number, submission_date: string) => ({ id, submission_date }) as SubmissionResult;

describe("newestFirst", () => {
  it("puts the latest submission first, whatever the API's order", () => {
    const subs = [sub(1, "2026-12-28T13:39:16"), sub(3, "2026-12-28T13:39:26"), sub(2, "2026-12-28T13:39:20")];
    expect(newestFirst(subs).map((s) => s.id)).toEqual([3, 2, 1]);
  });

  it("uses the id for submissions sent in the same second", () => {
    const at = "2026-12-28T13:39:16";
    expect(newestFirst([sub(1, at), sub(2, at)]).map((s) => s.id)).toEqual([2, 1]);
  });
});

describe("withSubmission", () => {
  it("replaces the older version of the submission, or adds it", () => {
    const list = [sub(2, "2026-12-28T13:39:20"), sub(1, "2026-12-28T13:39:16")];
    const graded = { ...list[0], submission_status: "SUCCESS" } as SubmissionResult;
    expect(withSubmission(list, graded)).toEqual([graded, list[1]]);
    expect(withSubmission(list, sub(3, "2026-12-28T13:39:30")).map((s) => s.id)).toEqual([3, 2, 1]);
  });
});

describe("isStillWaiting", () => {
  const now = Date.parse("2026-12-28T14:00:00Z");
  it.each([
    ["ENQUEUED", "2026-12-28T13:59:00", true],
    ["PROCESSING", "2026-12-28T13:30:00", true],
    ["SUCCESS", "2026-12-28T13:59:00", false],
    ["PENDING", "2020-05-01T10:00:00", false], // some never got a result
  ])("%s sent at %s: %s", (submission_status, date, expected) => {
    expect(isStillWaiting({ ...sub(1, date), submission_status } as SubmissionResult, now)).toBe(expected);
  });
});

describe("filesFromSubmission", () => {
  it("replaces the student's files, dropping the ones the submission did not have", () => {
    expect(filesFromSubmission({ "main.c": "old" }, { "main.c": "new", "extra.c": "x" }, {})).toEqual({ "main.c": "old" });
  });

  it("keeps the activity's version of files the student cannot edit", () => {
    const metadata = { "lib.h": { display: "read" as const }, "main.c": { display: "read_write" as const } };
    expect(
      filesFromSubmission({ "main.c": "old", "lib.h": "v1" }, { "main.c": "new", "lib.h": "v2" }, metadata),
    ).toEqual({ "main.c": "old", "lib.h": "v2" });
  });

  it("does not lose a file that cannot be deleted", () => {
    const metadata = { "util.c": { display: "write_cant_delete" as const } };
    expect(filesFromSubmission({ "main.c": "a" }, { "util.c": "u" }, metadata)).toEqual({ "main.c": "a", "util.c": "u" });
  });
});
