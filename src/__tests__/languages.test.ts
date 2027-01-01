import { describe, expect, it } from "vitest";
import { getMainFile, getTestCodeForLanguage, languageOptions } from "@/utils/constants";
import { parseStudentFiles } from "@/services/activitiesService";
import type { Activity } from "@/types";

const activity = (language: string, is_io_tested = true) => ({ language, is_io_tested }) as Activity;

describe("languages", () => {
  it("offers only the ones the API accepts", () => {
    expect(languageOptions.map((o) => o.value.split("_")[0])).toEqual(["c", "python", "go", "rust"]);
  });

  it("names the file each language runs from", () => {
    expect(languageOptions.map((o) => getMainFile(o.value))).toEqual(["main.c", "assignment_main.py", "main.go", "main.rs"]);
  });

  it("has sample tests that import the student's code by the name the runner uses", () => {
    expect(getTestCodeForLanguage("python_3.10")).toContain("import assignment_main");
    expect(getTestCodeForLanguage("rust_1.88.0")).toContain("use student_package::*;");
  });
});

describe("parseStudentFiles", () => {
  it("adds assignment_main.py to a Python activity without it, and it can't be deleted", () => {
    const { files, filesMetadata } = parseStudentFiles(activity("python"), { "util.py": "x" });
    expect(Object.keys(files)).toEqual(["assignment_main.py", "util.py"]);
    expect(filesMetadata["assignment_main.py"].display).toBe("write_cant_delete");
  });

  it("keeps the teacher's", () => {
    expect(parseStudentFiles(activity("python"), { "assignment_main.py": "x = 1" }).files).toEqual({ "assignment_main.py": "x = 1" });
  });

  it("doesn't add it with unit tests, in other languages, or when the teacher hid theirs", () => {
    const files_metadata = JSON.stringify({ "assignment_main.py": { display: "hidden" } });
    expect(parseStudentFiles(activity("python", false), { "util.py": "x" }).files).toEqual({ "util.py": "x" });
    expect(parseStudentFiles(activity("c"), { "util.c": "x" }).files).toEqual({ "util.c": "x" });
    expect(parseStudentFiles(activity("python"), { "util.py": "x", files_metadata }).files).toEqual({ "util.py": "x" });
  });
});
