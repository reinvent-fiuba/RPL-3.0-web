"use client";

import React, { useEffect, useState } from "react";
import { Box, CircularProgress } from "@mui/material";
import { useParams, useRouter } from "next/navigation";
import { useAppState } from "@/lib/state";
import * as coursesService from "@/services/coursesService";
import LoadError from "@/components/LoadError";

export default function CourseLayout({ children }: { children: React.ReactNode }) {
  const params = useParams();
  const courseId = Number(params.courseId);
  const state = useAppState();
  const router = useRouter();
  const [refusedCourseId, setRefusedCourseId] = useState<number | null>(null);
  const [loadedCourseId, setLoadedCourseId] = useState<number | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!courseId) return;
    let stale = false;
    setError(null);
    // What is there may be the previous course's.
    state.set("course", null);
    state.set("permissions", null);
    const unlessRefused = (e: { status?: number }) => { if (e?.status !== 403) throw e; return null; };
    Promise.all([
      coursesService.get(courseId).catch(unlessRefused),
      coursesService.getPermissions(courseId).catch(unlessRefused),
    ]).then(([course, permissions]) => {
      if (stale) return;
      state.set("course", course);
      state.set("permissions", permissions ?? []);
      if (!permissions) setRefusedCourseId(courseId);
      setLoadedCourseId(courseId);
    }).catch((e) => { if (!stale) setError(e); });
    return () => { stale = true; };
  }, [courseId, attempt]);

  // Not in the course, or still waiting to be accepted: the course list says which. Admins can look
  // at courses they are not in.
  const isAdmin = state.profile?.is_admin;
  useEffect(() => {
    if (state.profile && !isAdmin && refusedCourseId === courseId) router.replace("/courses");
  }, [refusedCourseId, courseId, state.profile, isAdmin, router]);

  if (error) return <LoadError what="el curso" error={error} onRetry={() => setAttempt((n) => n + 1)} />;
  // Until it is known what the person can do here, the pages would show the wrong things.
  if (loadedCourseId !== courseId || (refusedCourseId === courseId && !isAdmin)) {
    return <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}><CircularProgress /></Box>;
  }
  return <>{children}</>;
}
