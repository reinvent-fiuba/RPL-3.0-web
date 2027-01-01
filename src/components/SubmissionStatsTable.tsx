"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import NextLink from "next/link";
import Select from "@/components/Select";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as activitiesService from "@/services/activitiesService";
import * as statsService from "@/services/statsService";
import type { ActivityStats, StudentStats } from "@/services/statsService";
import type { Activity, Category } from "@/types";
import { matchesSearch } from "@/utils/search";
import { byName } from "@/utils/sort";

type Rows = { by: "student"; rows: StudentStats[] } | { by: "activity"; rows: ActivityStats[] };

/** How many submissions each student sent, or each activity got, and how they went. */
export default function SubmissionStatsTable({ courseId, initialDate = "" }: { courseId: number; initialDate?: string }) {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const [by, setBy] = useState<"student" | "activity">("student");
  const [date, setDate] = useState(initialDate);
  const [categoryId, setCategoryId] = useState(0);
  const [activityId, setActivityId] = useState(0);
  const [search, setSearch] = useState("");
  const [activities, setActivities] = useState<Activity[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [result, setResult] = useState<Rows | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    activitiesService.getAll(courseId).then((all) => setActivities(all.filter((a) => a.active).sort(byName))).catch(() => {});
    activitiesService.getCategories(courseId).then((all) => setCategories(all.sort(byName))).catch(() => {});
  }, [courseId]);

  useEffect(() => {
    let stale = false;
    setResult(null);
    setFailed(false);
    const filters = { date: date || undefined, categoryId: categoryId || undefined, activityId: activityId || undefined };
    const request: Promise<Rows> = by === "student"
      ? statsService.getSubmissionStatsByStudent(courseId, filters).then((rows) => ({ by, rows }))
      : statsService.getSubmissionStatsByActivity(courseId, filters).then((rows) => ({ by, rows }));
    request.then((r) => { if (!stale) setResult(r); }).catch(() => { if (!stale) setFailed(true); });
    return () => { stale = true; };
  }, [courseId, by, date, categoryId, activityId]);

  const rows = useMemo(() => {
    if (!result) return [];
    const all = result.by === "student"
      ? result.rows.map((r) => ({
          stats: r, id: r.id, name: `${r.name} ${r.surname}`, detail: r.student_id || r.username,
          href: `/courses/${courseId}/students/${r.id}`, solvers: "",
        }))
      : result.rows.map((r) => ({
          stats: r, id: r.id, name: r.name, detail: r.category_name,
          href: `/courses/${courseId}/activities/${r.id}`,
          solvers: `${r.total_submitters_with_at_least_one_successful_submission ?? 0} de ${r.total_submitters ?? 0}`,
        }));
    return all
      .filter((r) => matchesSearch(search, r.name, r.detail))
      .sort((a, b) => b.stats.total_submissions - a.stats.total_submissions || a.name.localeCompare(b.name, "es"));
  }, [result, search, courseId]);

  const average = (stats: { avg_submissions_by_student?: number | null }) => stats.avg_submissions_by_student ?? 0;
  const maxAverage = Math.max(...rows.map((r) => average(r.stats)), 1);

  const fieldSx = {
    fontSize: "13px", fontFamily: "inherit", color: t.text, background: t.surface, border: `1px solid ${t.border}`,
    borderRadius: "7px", padding: "7px 10px", minWidth: 0, maxWidth: 240, "&:focus": { borderColor: t.blue },
  };
  const headSx = {
    fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase" as const, letterSpacing: "0.4px",
    padding: "10px 14px", background: t.surface2, textAlign: "left" as const, whiteSpace: "nowrap" as const,
  };
  const cellSx = { fontSize: "13px", color: t.text, padding: "10px 14px", borderTop: `1px solid ${t.border}` };
  const columns = [
    { label: "Entregas", of: "total_submissions" },
    { label: "Exitosas", of: "successful_submissions" },
    { label: "Fallos de tests", of: "submissions_with_failures" },
    { label: "Compilación", of: "submissions_with_build_errors" },
    { label: "Ejecución", of: "submissions_with_runtime_errors" },
  ] as const;

  return (
    <Box>
      <Box sx={{ display: "flex", gap: "10px", flexWrap: "wrap", mb: "16px" }}>
        <Select
          aria-label="Ver por" value={by} sx={fieldSx}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setBy(e.target.value as "student" | "activity"); setSearch(""); setActivityId(0); }}
        >
          <option value="student">Por alumno</option>
          <option value="activity">Por actividad</option>
        </Select>
        <Box
          component="input" type="search" aria-label="Buscar" placeholder={by === "student" ? "Nombre o padrón" : "Actividad"} value={search} sx={fieldSx}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
        />
        <Select
          aria-label="Categoría" value={categoryId} sx={fieldSx}
          onChange={(e: React.ChangeEvent<HTMLSelectElement>) => { setCategoryId(Number(e.target.value)); setActivityId(0); }}
        >
          <option value={0}>Todas las categorías</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        {by === "student" && (
          <Select
            aria-label="Actividad" value={activityId} sx={fieldSx}
            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setActivityId(Number(e.target.value))}
          >
            <option value={0}>Todas las actividades</option>
            {activities.filter((a) => !categoryId || a.category_id === categoryId).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        )}
        <Box
          component="input" type="date" aria-label="Fecha" title="Solo las entregas de este día" value={date} sx={{ ...fieldSx, colorScheme: isDark ? "dark" : "light" }}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setDate(e.target.value)}
        />
        {date && (
          <Box component="button" onClick={() => setDate("")} sx={{ ...fieldSx, cursor: "pointer", color: t.blue, fontWeight: 600 }}>
            Todas las fechas
          </Box>
        )}
      </Box>

      {failed && <Typography role="alert" sx={{ fontSize: "14px", color: t.redText }}>No se pudieron cargar las entregas.</Typography>}
      {!result && !failed && <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}><CircularProgress sx={{ color: t.blue }} /></Box>}
      {result && rows.length === 0 && <Typography sx={{ fontSize: "14px", color: t.textMuted }}>No hay resultados con estos filtros.</Typography>}
      {result && rows.length > 0 && (
        <Box sx={{ border: `1px solid ${t.border}`, borderRadius: "10px", overflowX: "auto", background: t.surface }}>
          <Box component="table" sx={{ width: "100%", borderCollapse: "collapse", fontVariantNumeric: "tabular-nums" }}>
            <thead>
              <tr>
                <Box component="th" sx={headSx}>{result.by === "student" ? "Alumno" : "Actividad"}</Box>
                {result.by === "activity" && <Box component="th" sx={{ ...headSx, textAlign: "right" }}>La resolvieron</Box>}
                {result.by === "activity" && <Box component="th" title="Entregas de cada alumno que la intentó, en promedio" sx={headSx}>Promedio por alumno</Box>}
                {columns.map(({ label }) => <Box component="th" key={label} sx={{ ...headSx, textAlign: "right" }}>{label}</Box>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <Box component="td" sx={cellSx}>
                    <Box component={NextLink} href={r.href} sx={{ color: t.blue, fontWeight: 600, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}>{r.name}</Box>
                    <Typography component="span" sx={{ fontSize: "12px", color: t.textMuted, ml: "8px" }}>{r.detail}</Typography>
                  </Box>
                  {result.by === "activity" && <Box component="td" sx={{ ...cellSx, textAlign: "right" }}>{r.solvers}</Box>}
                  {result.by === "activity" && (
                    <Box component="td" sx={cellSx}>
                      <Box sx={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Box component="span" sx={{ width: "32px", textAlign: "right", color: average(r.stats) ? t.text : t.textSoft }}>
                          {average(r.stats).toLocaleString("es", { maximumFractionDigits: 1 })}
                        </Box>
                        <Box aria-hidden sx={{ width: "90px", height: 7, borderRadius: 4, background: t.surface2, overflow: "hidden" }}>
                          <Box sx={{ height: "100%", background: t.blue, width: `${(average(r.stats) / maxAverage) * 100}%` }} />
                        </Box>
                      </Box>
                    </Box>
                  )}
                  {columns.map(({ of }) => (
                    <Box component="td" key={of} sx={{ ...cellSx, textAlign: "right", color: r.stats[of] ? t.text : t.textSoft }}>{r.stats[of]}</Box>
                  ))}
                </tr>
              ))}
            </tbody>
          </Box>
        </Box>
      )}
    </Box>
  );
}
