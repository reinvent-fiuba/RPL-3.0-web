"use client";

import React, { useEffect, useState } from "react";
import { Badge, IconButton } from "@mui/material";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import { usePathname } from "next/navigation";
import { useGuardedPush } from "@/lib/unsavedChanges";
import * as coursesService from "@/services/coursesService";

const STUDENTS_CHANGED = "rpl:students-changed";

/** Call after accepting or removing a student, so the count follows. */
export const notifyStudentsChanged = () => window.dispatchEvent(new Event(STUDENTS_CHANGED));

/** Tells a teacher how many students wait to be accepted in the course. Hidden when nobody does. */
export default function PendingStudentsButton({ courseId, color }: { courseId: number; color: string }) {
  const [waiting, setWaiting] = useState(0);
  const pathname = usePathname();
  const push = useGuardedPush();

  useEffect(() => {
    let stale = false;
    const count = () => {
      coursesService.getAllStudentsByCourseId(courseId)
        .then((students) => { if (!stale) setWaiting(students.filter((s) => !s.accepted).length); })
        .catch(() => {});
    };
    count();
    window.addEventListener(STUDENTS_CHANGED, count);
    return () => { stale = true; window.removeEventListener(STUDENTS_CHANGED, count); };
  }, [courseId, pathname]);

  if (waiting === 0) return null;
  const label = waiting === 1 ? "1 alumno espera que lo aceptes" : `${waiting} alumnos esperan que los aceptes`;
  return (
    <IconButton size="small" aria-label={label} title={label} onClick={() => push(`/courses/${courseId}/students`)} sx={{ color, mx: "4px" }}>
      <Badge badgeContent={waiting} color="error"><NotificationsNoneIcon sx={{ fontSize: 20 }} /></Badge>
    </IconButton>
  );
}
