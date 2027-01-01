"use client";

import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import NewCourseForm from "@/components/NewCourseForm";
import Select from "@/components/Select";
import * as coursesService from "@/services/coursesService";
import type { Course } from "@/types";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

export default function CloneCoursePage() {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const [courses, setCourses] = useState<Course[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [selectedId, setSelectedId] = useState(0);

  useEffect(() => {
    coursesService.getAll()
      .then((all) => setCourses(all.sort((a, b) => b.semester_start_date.localeCompare(a.semester_start_date))))
      .catch(() => setFailed(true));
  }, []);

  const source = courses?.find((c) => c.id === selectedId);
  return (
    <Box>
      <Typography component="h1" sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
        Clonar curso
      </Typography>
      <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px", mb: "24px" }}>Copia las categorías y actividades de un curso para un nuevo cuatrimestre. Los alumnos y sus entregas no se copian.</Typography>
      {failed && <Typography role="alert" sx={{ fontSize: "14px", color: t.redText }}>No se pudieron cargar los cursos.</Typography>}
      {!courses && !failed && <CircularProgress sx={{ color: t.blue }} />}
      {courses && (
        <Box sx={{ maxWidth: "580px", mb: "16px" }}>
          <Box component="label" htmlFor="clone-source" sx={{ display: "block", fontSize: "13px", fontWeight: 600, color: t.text, mb: "6px" }}>Curso a copiar</Box>
          <Select
            id="clone-source" value={selectedId}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setSelectedId(Number(e.target.value))}
            sx={{ width: "100%", padding: "9px 11px", fontSize: "14px", fontFamily: "inherit", color: t.text, background: t.surface, border: `1px solid ${t.border}`, borderRadius: "7px" }}
          >
            <option value={0} disabled>Seleccioná un curso…</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.semester})</option>)}
          </Select>
        </Box>
      )}
      {source && <NewCourseForm key={source.id} source={source} />}
    </Box>
  );
}
