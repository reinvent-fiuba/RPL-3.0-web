import { describe, it, expect } from "vitest";
import { courseSections } from "@/utils/courses";
import type { Course } from "@/types";

const make = (id: number, active: boolean, enrolled: boolean, accepted = enrolled) =>
  ({ id, name: `c${id}`, active, enrolled, accepted }) as Course;
const ids = (courses: Course[], isAdmin: boolean) =>
  courseSections(courses, isAdmin).map((s) => [s.title, s.courses.map((c) => c.id)]);

describe("courseSections", () => {
  const courses = [make(1, false, false), make(2, true, false), make(3, false, true), make(4, true, true), make(5, true, true, false)];

  it("puts the student's courses first and hides finished ones they are not in", () => {
    expect(ids(courses, false)).toEqual([
      ["Mis cursos", [4]], ["Pendientes de aprobación", [5]], ["Otros cursos", [2]], ["Cursos terminados", [3]],
    ]);
  });

  it("lists every finished course for admins", () => {
    expect(ids(courses, true).at(-1)).toEqual(["Cursos terminados", [1, 3]]);
  });

  it("lists a course once, also if it finished while waiting", () => {
    expect(ids([make(6, false, true, false)], true)).toEqual([["Pendientes de aprobación", [6]]]);
  });

  it("leaves out empty sections", () => {
    expect(ids([make(2, true, false)], false)).toEqual([["Otros cursos", [2]]]);
  });
});
