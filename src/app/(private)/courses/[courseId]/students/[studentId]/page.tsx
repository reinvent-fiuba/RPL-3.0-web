"use client";

import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress, Dialog, DialogTitle, DialogContent, IconButton } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import CloseIcon from "@mui/icons-material/Close";
import { useParams, useRouter } from "next/navigation";
import SubmissionDetail, { StatusChip } from "@/components/SubmissionDetail";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as coursesService from "@/services/coursesService";
import * as statsService from "@/services/statsService";
import type { ActivityStats } from "@/services/statsService";
import * as submissionsService from "@/services/submissionsService";
import type { Student, SubmissionResult } from "@/types";

/** What a teacher sees of one student: their activities, and every submission with its code. */
export default function StudentPage() {
  const params = useParams();
  const courseId = Number(params.courseId);
  const studentId = Number(params.studentId);
  const router = useRouter();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const [student, setStudent] = useState<Student | null>(null);
  const [activities, setActivities] = useState<ActivityStats[]>([]);
  const [onlyTried, setOnlyTried] = useState(true);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<ActivityStats | null>(null);

  useEffect(() => {
    Promise.all([
      coursesService.getAllStudentsByCourseId(courseId),
      statsService.getSubmissionStatsByActivity(courseId, { studentId }),
    ]).then(([students, stats]) => {
      setStudent(students.find((s) => s.id === studentId) ?? null);
      setActivities(stats.sort((a, b) =>
        a.category_name.localeCompare(b.category_name, "es", { numeric: true }) || a.name.localeCompare(b.name, "es", { numeric: true })));
    }).catch(() => setFailed(true)).finally(() => setLoading(false));
  }, [courseId, studentId]);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}><CircularProgress sx={{ color: t.blue }} /></Box>;

  const shown = activities.filter((a) => !onlyTried || a.total_submissions > 0);
  const headSx = {
    fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase" as const, letterSpacing: "0.4px",
    padding: "10px 14px", background: t.surface2, textAlign: "left" as const,
  };
  const cellSx = { fontSize: "13px", color: t.text, padding: "10px 14px", borderTop: `1px solid ${t.border}` };

  return (
    <Box>
      <Box
        component="button"
        onClick={() => router.back()}
        sx={{
          display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", cursor: "pointer",
          color: t.textMuted, fontSize: "13px", fontWeight: 500, fontFamily: "inherit", padding: "4px 0", mb: "12px",
          "&:hover": { color: t.text },
        }}
      >
        <ArrowBackIcon sx={{ fontSize: 15 }} />
        Volver
      </Box>
      {failed || !student ? (
        <Typography role="alert" sx={{ fontSize: "14px", color: t.text }}>
          {failed ? "No se pudieron cargar las entregas del alumno." : "Este alumno no está en el curso."}
        </Typography>
      ) : (
        <>
          <Typography component="h1" sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
            {student.name} {student.surname}
          </Typography>
          <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px", mb: "20px" }}>
            {[student.student_id, student.email].filter(Boolean).join(" · ")}
          </Typography>

          <Box component="label" sx={{ display: "inline-flex", alignItems: "center", gap: "8px", fontSize: "13px", color: t.text, mb: "12px", cursor: "pointer" }}>
            <input type="checkbox" checked={onlyTried} onChange={(e) => setOnlyTried(e.target.checked)} />
            Solo actividades con entregas
          </Box>

          {shown.length === 0 ? (
            <Typography sx={{ fontSize: "14px", color: t.textMuted }}>No entregó nada todavía.</Typography>
          ) : (
            <Box sx={{ border: `1px solid ${t.border}`, borderRadius: "10px", overflowX: "auto", background: t.surface }}>
              <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
                <thead>
                  <tr>
                    <Box component="th" sx={headSx}>Actividad</Box>
                    <Box component="th" sx={headSx}>Categoría</Box>
                    <Box component="th" sx={{ ...headSx, textAlign: "right" }}>Puntos</Box>
                    <Box component="th" sx={{ ...headSx, textAlign: "right" }}>Entregas</Box>
                    <Box component="th" sx={headSx}>Estado</Box>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((a) => (
                    <tr key={a.id}>
                      <Box component="td" sx={cellSx}>
                        {a.total_submissions > 0 ? (
                          <Box
                            component="button"
                            onClick={() => setOpen(a)}
                            sx={{ background: "none", border: "none", padding: 0, color: t.blue, fontSize: "13px", fontWeight: 600, fontFamily: "inherit", textAlign: "left", cursor: "pointer", "&:hover": { textDecoration: "underline" } }}
                          >
                            {a.name}
                          </Box>
                        ) : a.name}
                      </Box>
                      <Box component="td" sx={{ ...cellSx, color: t.textMuted }}>{a.category_name}</Box>
                      <Box component="td" sx={{ ...cellSx, textAlign: "right" }}>{a.points}</Box>
                      <Box component="td" sx={{ ...cellSx, textAlign: "right" }}>{a.total_submissions}</Box>
                      <Box component="td" sx={{ ...cellSx, color: a.successful_submissions > 0 ? t.greenText : t.textMuted }}>
                        {a.successful_submissions > 0 ? "Resuelta" : a.total_submissions > 0 ? "Intentada" : "Sin comenzar"}
                      </Box>
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
          )}
          {open && (
            <SubmissionsDialog courseId={courseId} activity={open} student={student} onClose={() => setOpen(null)} t={t} />
          )}
        </>
      )}
    </Box>
  );
}

function SubmissionsDialog({ courseId, activity, student, onClose, t }: {
  courseId: number; activity: ActivityStats; student: Student; onClose: () => void; t: typeof lightTokens;
}) {
  const [submissions, setSubmissions] = useState<SubmissionResult[] | null>(null);
  const [selected, setSelected] = useState<SubmissionResult | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    submissionsService.getAllFromStudent(courseId, activity.id, student.id)
      .then((all) => { setSubmissions(all); setSelected(all[0] ?? null); })
      .catch(() => setFailed(true));
  }, [courseId, activity.id, student.id]);

  return (
    <Dialog open onClose={onClose} maxWidth="lg" fullWidth aria-labelledby="submissions-title">
      <DialogTitle id="submissions-title" sx={{ pr: "56px" }}>
        {activity.name}
        <Typography component="span" sx={{ fontSize: "14px", color: t.textMuted, ml: "10px" }}>{student.name} {student.surname}</Typography>
        <IconButton aria-label="Cerrar" onClick={onClose} sx={{ position: "absolute", top: 10, right: 10 }}><CloseIcon /></IconButton>
      </DialogTitle>
      <DialogContent sx={{ height: "75vh" }}>
        {failed && <Typography role="alert" sx={{ fontSize: "14px", color: t.redText }}>No se pudieron cargar las entregas.</Typography>}
        {!submissions && !failed && <CircularProgress sx={{ color: t.blue }} />}
        {submissions && (
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "260px minmax(0, 1fr)" }, gap: "20px" }}>
            <Box component="nav" aria-label="Entregas" sx={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {submissions.map((s) => (
                <Box
                  key={s.id}
                  component="button"
                  aria-current={s.id === selected?.id}
                  onClick={() => setSelected(s)}
                  sx={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px", flexWrap: "wrap", padding: "8px 10px",
                    background: s.id === selected?.id ? t.blueBg : "none", color: t.text, fontFamily: "inherit", fontSize: "12px",
                    border: `1px solid ${s.id === selected?.id ? t.blue : t.border}`, borderRadius: "8px", cursor: "pointer", textAlign: "left",
                  }}
                >
                  <span>{new Date(s.submission_date).toLocaleString("es", { dateStyle: "short", timeStyle: "short" })}{s.is_final_solution && " ★"}</span>
                  <StatusChip status={s.submission_status} t={t} />
                </Box>
              ))}
            </Box>
            {selected && (
              <SubmissionDetail
                key={selected.id}
                courseId={courseId}
                submission={selected}
                action={selected.is_final_solution && <Typography sx={{ fontSize: "12px", fontWeight: 700, color: t.greenText }}>★ Solución definitiva</Typography>}
              />
            )}
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
}
