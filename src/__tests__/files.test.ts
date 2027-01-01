import { describe, it, expect } from "vitest";
import { renamedFiles, withNames } from "@/utils/files";
import { byName } from "@/utils/sort";

const toPython = (name: string) => (name === "main.c" ? "assignment_main.py" : name.replace(/\.c$/, ".py"));

describe("renamedFiles", () => {
  it("never joins two files in one", () => {
    expect(renamedFiles(["main.c", "assignment_main.c", "utils.c", "utils.py", "notes.txt"], toPython)).toEqual({
      "main.c": "assignment_main.py", "assignment_main.c": "assignment_main_2.py",
      "utils.py": "utils.py", "utils.c": "utils_2.py", "notes.txt": "notes.txt",
    });
  });

  it("numbers names without an extension", () => {
    expect(renamedFiles(["a", "b"], () => "Makefile")).toEqual({ a: "Makefile", b: "Makefile_2" });
  });
});

it("withNames keeps the order and what isn't renamed", () => {
  expect(Object.entries(withNames({ a: 1, b: 2, c: 3 }, { b: "z" }))).toEqual([["a", 1], ["z", 2], ["c", 3]]);
});

it("byName puts Guía 2 before Guía 10", () => {
  expect(["Guía 10", "árboles", "Guía 2", "Bucles"].map((name) => ({ name })).sort(byName).map((x) => x.name))
    .toEqual(["árboles", "Bucles", "Guía 2", "Guía 10"]);
});
