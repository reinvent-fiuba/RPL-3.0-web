import type { Course } from "@/types";

/** The courses page's sections, in order and without the empty ones. A finished course is only
 * listed for the people already in it (and admins): it no longer takes new students. */
export function courseSections<C extends Course>(courses: C[], isAdmin: boolean): { title: string; courses: C[] }[] {
  const pending = (c: C) => !!c.enrolled && !c.accepted;
  return [
    { title: "Mis cursos", courses: courses.filter((c) => c.active && c.enrolled && c.accepted) },
    { title: "Pendientes de aprobación", courses: courses.filter(pending) },
    { title: "Otros cursos", courses: courses.filter((c) => c.active && !c.enrolled) },
    { title: "Cursos terminados", courses: courses.filter((c) => !c.active && !pending(c) && (c.enrolled || isAdmin)) },
  ].filter((section) => section.courses.length > 0);
}

// Enrolling only sends a request: the course opens once a teacher accepts it. The API enforces this too.
export function canOpenCourse(course: Pick<Course, "enrolled" | "accepted">, isAdmin: boolean): boolean {
  return isAdmin || (!!course.enrolled && !!course.accepted);
}
