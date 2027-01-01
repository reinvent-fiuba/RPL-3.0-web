"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  Box, Typography, CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions, IconButton,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import ExitToAppIcon from "@mui/icons-material/ExitToApp";
import { useRouter } from "next/navigation";
import { useAppState } from "@/lib/state";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as coursesService from "@/services/coursesService";
import { canOpenCourse, courseSections } from "@/utils/courses";
import type { Course } from "@/types";
import CustomSnackbar from "@/components/CustomSnackbar";
import LoadError from "@/components/LoadError";

// ─── Course Card ───────────────────────────────────────────────────────────────

type CourseCardProps = {
  course: Course;
  isAdmin: boolean;
  onOpen: () => void;
  onEnroll: () => Promise<void>;
  onLeave: () => void;
  t: typeof lightTokens;
};

function CourseCard({ course, isAdmin, onOpen, onEnroll, onLeave, t }: CourseCardProps) {
  const [enrolling, setEnrolling] = useState(false);
  const canOpen = canOpenCourse(course, isAdmin);

  const handleEnroll = async () => {
    setEnrolling(true);
    await onEnroll();
    setEnrolling(false);
  };

  return (
    <Box
      sx={{
        position: "relative",
        background: t.surface,
        border: `1px solid ${t.border}`,
        borderRadius: "12px",
        padding: "20px 22px",
        display: "flex",
        flexDirection: "column",
        transition: "border-color 0.13s, box-shadow 0.13s",
        cursor: canOpen ? "pointer" : "default",
        ...(canOpen && {
          "&:hover": {
            borderColor: t.blue,
            boxShadow: `0 0 0 3px ${t.blueBg}`,
          },
        }),
      }}
      onClick={canOpen ? onOpen : undefined}
    >
      {/* Status badge */}
      <Box
        sx={{
          position: "absolute",
          top: "16px",
          right: "16px",
          borderRadius: "20px",
          padding: "2px 9px",
          fontSize: "11px",
          fontWeight: 600,
          background: course.active ? t.greenBg : t.surface2,
          color: course.active ? t.green : t.textMuted,
        }}
      >
        {course.active ? "Activo" : "Finalizado"}
      </Box>

      {/* Subject code */}
      <Typography
        sx={{
          fontSize: "11px",
          fontWeight: 700,
          color: t.textSoft,
          letterSpacing: "0.8px",
          textTransform: "uppercase",
          mb: "6px",
        }}
      >
        {course.subject_id}
      </Typography>

      {/* Course name */}
      <Typography
        sx={{
          fontSize: "17px",
          fontWeight: 700,
          lineHeight: 1.3,
          color: t.text,
          pr: "72px",
          mb: "8px",
        }}
      >
        {course.name}
      </Typography>

      {/* Description */}
      <Typography
        sx={{
          fontSize: "13px",
          color: t.textMuted,
          lineHeight: 1.55,
          flexGrow: 1,
          mb: "16px",
        }}
      >
        {course.description}
      </Typography>

      {/* Footer */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          borderTop: `1px solid ${t.border}`,
          pt: "14px",
          mt: "auto",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <Typography sx={{ fontSize: "12px", color: t.textMuted, fontWeight: 500 }}>
          {course.semester}
        </Typography>

        <Box sx={{ flex: 1 }} />
        {course.enrolled && (
          <IconButton size="small" aria-label={`Salir de ${course.name} (${course.semester})`} title="Salir del curso" onClick={onLeave} sx={{ color: t.textMuted, mr: "8px" }}>
            <ExitToAppIcon sx={{ fontSize: 18 }} />
          </IconButton>
        )}

        {canOpen ? (
          <Box
            component="button"
            onClick={(e) => { e.stopPropagation(); onOpen(); }}
            sx={{
              background: t.blue,
              color: "#fff",
              border: "none",
              borderRadius: "7px",
              padding: "6px 14px",
              fontSize: "13px",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: "pointer",
            }}
          >
            Abrir
          </Box>
        ) : course.enrolled ? (
          <Typography
            sx={{
              background: t.surface2,
              color: t.textMuted,
              borderRadius: "7px",
              padding: "6px 14px",
              fontSize: "13px",
              fontWeight: 600,
            }}
          >
            Esperando aprobación
          </Typography>
        ) : (
          <Box
            component="button"
            onClick={handleEnroll}
            disabled={enrolling}
            sx={{
              background: t.blue,
              color: "#fff",
              border: "none",
              borderRadius: "7px",
              padding: "6px 14px",
              fontSize: "13px",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: enrolling ? "default" : "pointer",
              opacity: enrolling ? 0.7 : 1,
              transition: "opacity 0.12s",
            }}
          >
            {enrolling ? "Inscribiendo…" : "Inscribirse"}
          </Box>
        )}
      </Box>
    </Box>
  );
}

// ─── Page ──────────────────────────────────────────────────────────────────────

export default function CoursesPage() {
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [leaving, setLeaving] = useState<Course | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const state = useAppState();
  const router = useRouter();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const profile = state.profile as { id: number; is_admin?: boolean } | undefined;
  const isAdmin = !!profile?.is_admin;

  useEffect(() => {
    if (!profile) return;
    setLoading(true);
    setLoadError(null);
    Promise.all([
      coursesService.getAll(),
      coursesService.getAllByUser(profile.id),
    ]).then(([all, enrolled]) => {
      const enrolledIds = new Set(enrolled.map((c: Course) => c.id));
      const merged = all.map((c: Course) => ({ ...c, enrolled: enrolledIds.has(c.id) }));
      setCourses(merged);
    }).catch(setLoadError).finally(() => setLoading(false));
  }, [profile, attempt]);

  const handleEnroll = useCallback(async (courseId: number) => {
    try {
      await coursesService.enroll(courseId);
      setCourses((prev) => prev.map((c) => c.id === courseId ? { ...c, enrolled: true, accepted: false } : c));
    } catch {
      setError("Error al inscribirse en el curso");
    }
  }, []);

  const handleLeave = async () => {
    if (!leaving) return;
    const { id } = leaving;
    setLeaving(null);
    try {
      await coursesService.unenroll(id);
      setCourses((prev) => prev.map((c) => (c.id === id ? { ...c, enrolled: false, accepted: false } : c)));
    } catch {
      setError("Error al salir del curso");
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}>
        <CircularProgress sx={{ color: t.blue }} />
      </Box>
    );
  }

  if (loadError) return <LoadError what="la lista de cursos" error={loadError} onRetry={() => setAttempt((n) => n + 1)} />;

  const sections = courseSections(courses, isAdmin);

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: "28px" }}>
        <Box>
          <Typography
            sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}
          >
            Cursos
          </Typography>
          <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px" }}>
            {isAdmin
              ? "Gestioná tus cursos y actividades"
              : courses.some((c) => c.enrolled)
                ? "Entrá a tus cursos o inscribite a otro"
                : "Inscribite a un curso para comenzar"}
          </Typography>
        </Box>

        {isAdmin && (
          <Box
            component="button"
            onClick={() => router.push("/courses/create")}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              background: t.blue,
              color: "#fff",
              border: "none",
              borderRadius: "8px",
              padding: "9px 16px",
              fontSize: "13px",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <AddIcon sx={{ fontSize: 16 }} />
            Nuevo curso
          </Box>
        )}
      </Box>

      {sections.length > 0 ? sections.map((section) => (
        <Box component="section" key={section.title} aria-label={section.title} sx={{ mb: "32px" }}>
          <Typography component="h2" sx={{ fontSize: "17px", fontWeight: 700, color: t.text, mb: "12px" }}>
            {section.title}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(310px, 1fr))",
              gap: "16px",
            }}
          >
            {section.courses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                isAdmin={isAdmin}
                onOpen={() => router.push(`/courses/${course.id}/dashboard`)}
                onEnroll={() => handleEnroll(course.id)}
                onLeave={() => setLeaving(course)}
                t={t}
              />
            ))}
          </Box>
        </Box>
      )) : (
        <Box sx={{ textAlign: "center", py: 8 }}>
          <Typography sx={{ fontSize: "15px", color: t.textMuted }}>
            No hay cursos disponibles.
          </Typography>
        </Box>
      )}

      <Dialog open={!!leaving} onClose={() => setLeaving(null)} aria-labelledby="leave-course-title" maxWidth="xs" fullWidth>
        <DialogTitle id="leave-course-title">¿Salir de {leaving?.name}?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Vas a dejar de ver sus actividades. Para volver, un docente tiene que aceptarte de nuevo.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeaving(null)}>Cancelar</Button>
          <Button color="error" onClick={handleLeave}>Salir del curso</Button>
        </DialogActions>
      </Dialog>

      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
    </Box>
  );
}
