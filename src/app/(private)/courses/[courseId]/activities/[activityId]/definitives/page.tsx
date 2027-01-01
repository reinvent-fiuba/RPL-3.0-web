"use client";

import React, { useState, useEffect } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useParams, useRouter } from "next/navigation";
import MultipleTabsEditor from "@/components/MultipleTabsEditor";
import * as activitiesService from "@/services/activitiesService";
import * as submissionsService from "@/services/submissionsService";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import type { Activity } from "@/types";

export default function DefinitivesPage() {
  const params = useParams();
  const courseId = Number(params.courseId);
  const activityId = Number(params.activityId);
  const router = useRouter();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const [activity, setActivity] = useState<Activity | null>(null);
  const [solutions, setSolutions] = useState<submissionsService.DefinitiveSolution[]>([]);
  const [selected, setSelected] = useState(0);
  const [loading, setLoading] = useState(true);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    Promise.all([activitiesService.get(courseId, activityId), submissionsService.getFinalSolutions(courseId, activityId)])
      .then(([a, s]) => { setActivity(a); setSolutions(s); })
      .catch((e) => setProblem(
        e?.status === 403
          ? "Para ver las soluciones de los demás, primero marcá la tuya como definitiva."
          : "No se pudieron cargar las soluciones. Probá de nuevo más tarde.",
      ))
      .finally(() => setLoading(false));
  }, [courseId, activityId]);

  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}><CircularProgress sx={{ color: t.blue }} /></Box>;

  return (
    <Box>
      <Box
        component="button"
        onClick={() => router.push(`/courses/${courseId}/activities/${activityId}`)}
        sx={{
          display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", cursor: "pointer",
          color: t.textMuted, fontSize: "13px", fontWeight: 500, fontFamily: "inherit", padding: "4px 0", mb: "12px",
          "&:hover": { color: t.text },
        }}
      >
        <ArrowBackIcon sx={{ fontSize: 15 }} />
        Volver a la actividad
      </Box>
      <Typography component="h1" sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
        Soluciones definitivas
      </Typography>
      <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px", mb: "20px" }}>{activity?.name}</Typography>

      {problem && <Typography role="alert" sx={{ fontSize: "14px", color: t.text }}>{problem}</Typography>}
      {!problem && solutions.length === 0 && (
        <Typography sx={{ fontSize: "14px", color: t.textMuted }}>Nadie marcó una solución definitiva todavía.</Typography>
      )}

      {activity && solutions.length > 0 && (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "180px 1fr" }, gap: "16px" }}>
          <Box
            component="nav"
            aria-label="Soluciones"
            sx={{ display: "flex", flexDirection: { xs: "row", md: "column" }, gap: "4px", overflow: "auto", maxHeight: { md: "65vh" } }}
          >
            {solutions.map(({ mine }, i) => (
              <Box
                key={i}
                component="button"
                aria-current={i === selected}
                onClick={() => setSelected(i)}
                sx={{
                  background: i === selected ? t.blueBg : "none", color: i === selected ? t.blue : t.text,
                  border: "none", borderRadius: "7px", padding: "8px 12px", fontSize: "13px", flexShrink: 0,
                  fontWeight: i === selected ? 700 : 500, fontFamily: "inherit", textAlign: "left", cursor: "pointer",
                  "&:hover": { background: i === selected ? t.blueBg : t.surface2 },
                }}
              >
                {mine ? "Mi solución" : `Solución ${i + 1 - solutions.filter((s) => s.mine).length}`}
              </Box>
            ))}
          </Box>
          <MultipleTabsEditor key={selected} files={solutions[selected].files} language={activity.language} readOnly height="60vh" />
        </Box>
      )}
    </Box>
  );
}
