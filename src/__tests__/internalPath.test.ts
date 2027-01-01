import { describe, it, expect } from "vitest";
import { internalPath } from "@/utils/internalPath";

describe("internalPath", () => {
  it.each(["/courses/1/students", "/courses/1/activities?q=a#b"])("follows %s, a page of this site", (next) => {
    expect(internalPath(next)).toBe(next);
  });

  it.each([
    null, "", "javascript:alert(1)", " javascript:alert(1)", "java\nscript:alert(1)", "data:text/html,x",
    "https://example.test/login", "//example.test", "/\\example.test", "\\\\example.test", "/.//example.test", "http://[",
  ])("goes to the courses instead of %j", (next) => {
    expect(internalPath(next)).toBe("/courses");
  });
});
