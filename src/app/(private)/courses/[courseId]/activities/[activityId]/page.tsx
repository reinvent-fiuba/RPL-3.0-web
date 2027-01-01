"use client";

import React, { useEffect, useState, useCallback, useRef } from "react";
import {
  Box, Typography, CircularProgress, Button, Dialog, DialogTitle, DialogContent, DialogContentText, DialogActions,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useParams, useRouter } from "next/navigation";
import { useAppState } from "@/lib/state";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as activitiesService from "@/services/activitiesService";
import { trackEvent } from "@/lib/analytics";
import * as submissionsService from "@/services/submissionsService";
import MultipleTabsEditor from "@/components/MultipleTabsEditor";
import SubmissionDetail, { StatusChip } from "@/components/SubmissionDetail";
import CustomSnackbar from "@/components/CustomSnackbar";
import Select from "@/components/Select";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { markdownSx } from "@/theme/markdown";
import type { Activity, FilesMetadata, SubmissionResult } from "@/types";
import { hasPermission } from "@/utils/permissions";
import { filesFromSubmission, isStillWaiting, sameFiles, withSubmission } from "@/utils/submissions";
import { readDraft, removeDraft, saveDraft } from "@/utils/drafts";
import { submissionStatus } from "@/utils/submissionStatus";
import { apiErrorText } from "@/utils/apiErrors";

// ─── Language badge (reuse pattern from activities page) ──────────────────────

const LANG_META: Record<string, { label: string; color: string }> = {
  python: { label: "Python", color: "#3572A5" }, python3: { label: "Python", color: "#3572A5" },
  java: { label: "Java", color: "#B07219" }, c: { label: "C", color: "#555" },
  cpp: { label: "C++", color: "#F34B7D" }, "c++": { label: "C++", color: "#F34B7D" },
  javascript: { label: "JS", color: "#c4a000" }, haskell: { label: "Haskell", color: "#5E5186" },
  go: { label: "Go", color: "#00ACD7" }, rust: { label: "Rust", color: "#CE4A00" },
};
function getLangMeta(lang: string) { const k = lang.split("_")[0].toLowerCase(); return LANG_META[k] ?? { label: lang, color: "#666" }; }

function LangBadge({ lang }: { lang: string }) {
  const { label, color } = getLangMeta(lang);
  return (
    <Box sx={{ display: "inline-block", background: color + "22", color, borderRadius: "4px", padding: "2px 7px", fontSize: "11px", fontWeight: 700, lineHeight: 1.6 }}>
      {label}
    </Box>
  );
}

// ─── Waiting for the result ────────────────────────────────────────────────────

function waitingText(sending: boolean, status: string | null, slow: boolean): { title: string; detail: string } {
  if (sending) return { title: "Enviando tu entrega…", detail: "Un momento." };
  if (slow) return { title: "Está tardando más de lo habitual", detail: "Podés seguir trabajando: cuando esté el resultado, va a aparecer acá y en el Historial." };
  if (status === "PROCESSING") return { title: "Ejecutando las pruebas…", detail: "Esto puede tardar unos segundos." };
  return { title: "Entrega enviada", detail: "Está en cola, esperando su turno para ejecutarse." };
}

function WaitingForResult({ sending, status, slow, t }: { sending: boolean; status: string | null; slow: boolean; t: typeof lightTokens }) {
  const { title, detail } = waitingText(sending, status, slow);
  return (
    <Box
      role="status"
      sx={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", gap: "6px", background: t.blueBg, borderRadius: "10px", padding: "36px 20px", mb: "16px" }}
    >
      <CircularProgress size={36} aria-hidden sx={{ color: t.blue, mb: "10px" }} />
      <Typography sx={{ fontSize: "16px", fontWeight: 700, color: t.text }}>{title}</Typography>
      <Typography sx={{ fontSize: "14px", color: t.textMuted }}>{detail}</Typography>
    </Box>
  );
}

// ─── Right panel tabs ─────────────────────────────────────────────────────────

type RightTab = "problema" | "resultados" | "historial";

function RightTabBar({ active, onChange, submissionCount, historialCount, t }: { active: RightTab; onChange: (t: RightTab) => void; submissionCount: number; historialCount: number; t: typeof lightTokens }) {
  const tabs: { key: RightTab; label: string }[] = [
    { key: "problema",   label: "Problema" },
    { key: "resultados", label: `Resultados${submissionCount > 0 ? ` (${submissionCount})` : ""}` },
    { key: "historial",  label: `Historial (${historialCount})` },
  ];
  return (
    <Box sx={{ display: "flex", borderBottom: `1px solid ${t.border}`, flexShrink: 0 }}>
      {tabs.map(({ key, label }) => (
        <Box
          key={key}
          component="button"
          onClick={() => onChange(key)}
          sx={{
            background: "none", border: "none", cursor: "pointer", fontFamily: "inherit",
            padding: "0 16px", height: "42px", fontSize: "13px",
            color: active === key ? t.blue : t.textMuted,
            fontWeight: active === key ? 600 : 400,
            borderBottom: `2px solid ${active === key ? t.blue : "transparent"}`,
            transition: "color 0.12s, border-color 0.12s",
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </Box>
      ))}
    </Box>
  );
}

// ─── Historial row ────────────────────────────────────────────────────────────

function HistorialRow({ sub, onSelect, t }: { sub: SubmissionResult; onSelect: () => void; t: typeof lightTokens }) {
  const { label, icon, color } = submissionStatus(sub.submission_status);
  const date = new Date(sub.submission_date);
  const testCount = (sub.io_tests_run_results?.length ?? 0) + (sub.unit_tests_run_results?.length ?? 0);
  return (
    <Box
      onClick={onSelect}
      sx={{
        display: "flex", alignItems: "center", gap: "12px", padding: "10px 14px",
        borderRadius: "9px", border: `1px solid ${t.border}`, mb: "6px", cursor: "pointer",
        transition: "border-color 0.12s", "&:hover": { borderColor: t.blue },
      }}
    >
      <Box sx={{ width: 28, height: 28, borderRadius: "50%", background: t[color], display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Typography sx={{ color: "#fff", fontSize: "12px", fontWeight: 700 }}>{icon}</Typography>
      </Box>
      <Box sx={{ flex: 1 }}>
        <Typography sx={{ fontSize: "13px", fontWeight: 600, color: t.text }}>{label}</Typography>
        {(testCount > 0 || sub.is_final_solution) && (
          <Typography sx={{ fontSize: "11px", color: t.textMuted }}>
            {[testCount > 0 && `${testCount} tests`, sub.is_final_solution && "Solución definitiva"].filter(Boolean).join(" · ")}
          </Typography>
        )}
      </Box>
      <Typography sx={{ fontSize: "11px", color: t.textSoft, textAlign: "right" }}>
        {date.toLocaleDateString("es", { day: "2-digit", month: "short" })}<br />
        {date.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" })}
      </Typography>
    </Box>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function SolveActivityPage() {
  const params = useParams();
  const courseId = Number(params.courseId);
  const activityId = Number(params.activityId);
  const router = useRouter();
  const state = useAppState();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const permissions = (state.permissions as string[]) || [];
  const canManage = hasPermission(permissions, "activity_manage");

  const [activity, setActivity] = useState<Activity | null>(null);
  const [files, setFiles] = useState<Record<string, string>>({});
  const [filesMetadata, setFilesMetadata] = useState<FilesMetadata>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  // A submission was sent and its result has not arrived. After a while, `slow`: another one can be sent.
  const [watching, setWatching] = useState(false);
  const [slow, setSlow] = useState(false);
  const [liveStatus, setLiveStatus] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<SubmissionResult[]>([]);
  const [selectedSub, setSelectedSub] = useState<SubmissionResult | null>(null);
  const [activeTab, setActiveTab] = useState<RightTab>("problema");
  const [siblings, setSiblings] = useState<Activity[]>([]);
  const [confirmingFinal, setConfirmingFinal] = useState(false);
  const [markingFinal, setMarkingFinal] = useState(false);
  // Where to go once the student accepts losing what they did not send.
  const [leavingTo, setLeavingTo] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [warning, setWarning] = useState("");
  const userId = state.profile?.id;
  // The editor's files when last opened, loaded or sent: anything else is work that would be lost.
  const savedFiles = useRef<Record<string, string>>({});
  const latestFiles = useRef<Record<string, string>>({});
  const startingFiles = useRef<Record<string, string>>({});
  const draftKept = useRef(false);
  const [draftRestored, setDraftRestored] = useState(false);
  const [filesToLoad, setFilesToLoad] = useState<Record<string, string> | null>(null);
  const watcher = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  const hasUnsentChanges = () => !sameFiles(latestFiles.current, savedFiles.current);

  const updateDraft = useCallback(() => {
    if (userId === undefined) return;
    if (sameFiles(latestFiles.current, savedFiles.current)) {
      removeDraft(userId, activityId);
      setDraftRestored(false);
    } else {
      draftKept.current = saveDraft(userId, activityId, latestFiles.current);
    }
  }, [userId, activityId]);

  const editFiles = (next: Record<string, string>) => {
    latestFiles.current = next;
    setFiles(next);
    updateDraft();
  };

  const startWatching = useCallback((submissionId: number, language: string) => {
    watcher.current?.abort();
    setWatching(true);
    setSlow(false);
    watcher.current = submissionsService.watchStatus(courseId, submissionId, {
      onStatus: setLiveStatus,
      onResult: (result) => {
        if (result.ai_hint) trackEvent("hint_shown", { language, submission_status: result.submission_status });
        setWatching(false);
        setLiveStatus(result.submission_status);
        setSubmissions((prev) => withSubmission(prev, result));
        setSelectedSub(result);
        setActiveTab("resultados");
      },
      onSlow: () => {
        trackEvent("result_timeout", { language, reason: "timeout" });
        setSlow(true);
      },
      onLost: () => {
        trackEvent("result_timeout", { language, reason: "error" });
        setWatching(false);
        setLiveStatus(null);
        setWarning("No pudimos seguir tu entrega. Recargá la página para ver el resultado.");
      },
    });
  }, [courseId]);

  // Waits for the profile, which the draft needs.
  const load = useCallback(async (isCurrent: () => boolean) => {
    if (userId === undefined) return;
    setLoading(true);
    setLoadError("");
    try {
      const [act, subs] = await Promise.all([
        activitiesService.get(courseId, activityId),
        submissionsService.getAll(courseId, activityId).catch(() => null),
      ]);
      const raw = await activitiesService.getStartingFilesForStudent(courseId, act.starting_rplfile_id);
      if (!isCurrent()) return;
      const { files: starting, filesMetadata: metadata } = activitiesService.parseStudentFiles(act, raw);
      const draft = readDraft(userId, activityId);
      const opened = draft ? filesFromSubmission(draft, starting, metadata) : starting;
      startingFiles.current = starting;
      savedFiles.current = starting;
      latestFiles.current = opened;
      draftKept.current = !!draft;
      setActivity(act);
      setFiles(opened);
      setFilesMetadata(metadata);
      setDraftRestored(!sameFiles(opened, starting));
      setSubmissions(subs ?? []);
      if (!subs) setWarning("No pudimos cargar tus entregas anteriores. Recargá la página para verlas.");
      const last = subs?.[0];
      if (last && isStillWaiting(last)) {
        setLiveStatus(last.submission_status);
        setActiveTab("resultados");
        startWatching(last.id, act.language);
      } else if (last) {
        setSelectedSub(last);
      }
    } catch (err: unknown) {
      if (!isCurrent()) return;
      setLoadError((err as { status?: number })?.status === 404
        ? "Actividad no encontrada."
        : "No pudimos cargar la actividad. Revisá tu conexión y probá de nuevo.");
    }
    setLoading(false);
  }, [courseId, activityId, userId, startWatching]);

  useEffect(() => {
    let current = true;
    load(() => current);
    return () => { current = false; watcher.current?.abort(); };
  }, [load]);

  // The rest of the category, to move on without going back to the list.
  const categoryId = activity?.category_id;
  useEffect(() => {
    if (categoryId === undefined) return;
    activitiesService.getAll(courseId)
      .then((all) => setSiblings(
        all.filter((a) => a.category_id === categoryId && (a.active || a.id === activityId))
          .sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true })),
      ))
      .catch(() => {});
  }, [courseId, activityId, categoryId]);

  const handleSubmit = async () => {
    if (!activity) return;
    const sent = files;
    setSubmitting(true);
    setError("");
    setLiveStatus("ENQUEUED");
    // Show the wait where the result will appear, without the previous result under it.
    const previous = { tab: activeTab, sub: selectedSub, status: liveStatus };
    setSelectedSub(null);
    setActiveTab("resultados");
    let submissionId: number;
    try {
      submissionId = (await submissionsService.submit(courseId, activityId, sent)).id;
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al enviar la solución"));
      setLiveStatus(previous.status);
      setSelectedSub(previous.sub);
      setActiveTab(previous.tab);
      setSubmitting(false);
      return;
    }
    // From here on it was sent: whatever else fails, it must not look like it wasn't.
    savedFiles.current = sent;
    updateDraft();
    trackEvent("submission_sent", { language: activity.language, test_type: activity.is_io_tested ? "io" : "unit" });
    const subs = await submissionsService.getAll(courseId, activityId).catch(() => null);
    if (!mounted.current) return;
    if (subs) setSubmissions(subs);
    startWatching(submissionId, activity.language);
    setSubmitting(false);
  };

  const handleSelectHistorial = async (sub: SubmissionResult) => {
    try {
      const full = await submissionsService.get(courseId, activityId, sub.id);
      setSelectedSub(full);
      setActiveTab("resultados");
    } catch {
      setError("Error al cargar el detalle de la entrega");
    }
  };

  const loadFiles = (next: Record<string, string>) => {
    savedFiles.current = next;
    editFiles(next);
    setFilesToLoad(null);
  };

  const handleLoadSubmission = (submitted: Record<string, string>) => {
    const next = filesFromSubmission(submitted, files, filesMetadata);
    if (hasUnsentChanges()) setFilesToLoad(next);
    else loadFiles(next);
  };

  const leaveTo = (path: string) => {
    if (hasUnsentChanges() && !draftKept.current) setLeavingTo(path);
    else router.push(path);
  };

  const finalSubmission = submissions.find((s) => s.is_final_solution);

  const handleMarkAsFinal = async () => {
    if (!selectedSub) return;
    setMarkingFinal(true);
    try {
      await submissionsService.markAsFinal(courseId, activityId, selectedSub.id);
      setSubmissions((prev) => prev.map((s) => (s.id === selectedSub.id ? { ...s, is_final_solution: true } : s)));
    } catch {
      setError("No se pudo marcar la solución como definitiva");
    } finally {
      setMarkingFinal(false);
      setConfirmingFinal(false);
    }
  };

  const isProcessing = watching || submitting;
  const canSubmit = !submitting && (!watching || slow);

  if (loading) {
    return (
      <Box sx={{ position: "fixed", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", zIndex: 150, bgcolor: t.bg }}>
        <CircularProgress sx={{ color: t.blue }} />
      </Box>
    );
  }

  if (loadError || !activity) {
    return (
      <Box sx={{ position: "fixed", top: "54px", left: 0, right: 0, bottom: 0, zIndex: 150, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: "16px", px: "20px", textAlign: "center", bgcolor: t.bg }}>
        <Typography role="alert" sx={{ fontSize: "15px", color: t.text }}>{loadError}</Typography>
        <Box sx={{ display: "flex", gap: "10px" }}>
          <Button onClick={() => router.push(`/courses/${courseId}/activities`)}>Volver a actividades</Button>
          <Button variant="contained" onClick={() => load(() => true)}>Reintentar</Button>
        </Box>
      </Box>
    );
  }

  const currentStatus = liveStatus ?? (submissions[0]?.submission_status ?? null);

  const outlineButtonSx = {
    background: "none", border: `1px solid ${t.border}`, borderRadius: "7px", padding: "5px 12px", fontSize: "12px",
    fontWeight: 600, color: t.textMuted, fontFamily: "inherit", cursor: "pointer", flexShrink: 0,
    "&:hover:not(:disabled)": { borderColor: t.blue, color: t.blue },
    "&:disabled": { cursor: "default", opacity: 0.55 },
  };

  let finalAction: React.ReactNode = null;
  if (selectedSub && finalSubmission?.id === selectedSub.id) {
    finalAction = <Typography sx={{ fontSize: "12px", fontWeight: 700, color: t.greenText }}>★ Solución definitiva</Typography>;
  } else if (selectedSub?.submission_status === "SUCCESS" && !finalSubmission) {
    finalAction = (
      <Box component="button" onClick={() => setConfirmingFinal(true)} sx={outlineButtonSx}>
        Marcar como solución definitiva
      </Box>
    );
  }

  const canSeeSolutions = canManage || !!finalSubmission;

  return (
    <>
      {/* Full-screen overlay that sits above sidebar, below global TopBar */}
      <Box
        sx={{
          position: "fixed",
          top: "54px",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 150,
          display: "flex",
          flexDirection: "column",
          bgcolor: t.bg,
        }}
      >
        {/* Solver TopBar */}
        <Box
          sx={{
            minHeight: "50px",
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            flexWrap: { xs: "wrap", md: "nowrap" },
            px: "16px",
            py: { xs: "8px", md: 0 },
            gap: { xs: "8px", md: "12px" },
            background: t.surface,
            borderBottom: `1px solid ${t.border}`,
          }}
        >
          {/* Left: back + activity info */}
          <Box
            component="button"
            onClick={() => leaveTo(`/courses/${courseId}/activities`)}
            sx={{ display: "flex", alignItems: "center", gap: "6px", background: "none", border: "none", cursor: "pointer", color: t.textMuted, fontFamily: "inherit", fontSize: "13px", fontWeight: 500, "&:hover": { color: t.text }, flexShrink: 0 }}
          >
            <ArrowBackIcon sx={{ fontSize: 15 }} />
            Actividades
          </Box>

          <Box sx={{ width: "1px", height: "18px", background: t.border, flexShrink: 0 }} />

          {siblings.length > 1 ? (
            <Select
              aria-label="Cambiar de actividad"
              title="Actividades de esta categoría"
              value={activityId}
              onChange={(e: React.ChangeEvent<HTMLSelectElement>) => leaveTo(`/courses/${courseId}/activities/${e.target.value}`)}
              sx={{ fontSize: "14px", fontWeight: 700, color: t.text, background: t.surface, border: `1px solid ${t.border}`, borderRadius: "7px", padding: "5px 8px", fontFamily: "inherit", cursor: "pointer", maxWidth: 280, minWidth: 0, textOverflow: "ellipsis" }}
            >
              {siblings.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </Select>
          ) : (
            <Typography sx={{ fontSize: "14px", fontWeight: 700, color: t.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: 280 }}>
              {activity.name}
            </Typography>
          )}

          <LangBadge lang={activity.language} />

          <Typography sx={{ fontSize: "12px", color: t.textMuted, flexShrink: 0 }}>
            {activity.points} puntos
          </Typography>

          <StatusChip status={currentStatus} t={t} size="sm" />

          <Box sx={{ flex: 1 }} />

          <Box
            component="button"
            disabled={!canSeeSolutions}
            title={canSeeSolutions ? undefined : "Marcá tu solución definitiva para ver las de los demás"}
            onClick={() => leaveTo(`/courses/${courseId}/activities/${activityId}/definitives`)}
            sx={outlineButtonSx}
          >
            Ver otras soluciones
          </Box>

          {canManage && (
            <Box
              component="button"
              onClick={() => leaveTo(`/courses/${courseId}/activities/${activityId}/edit`)}
              sx={outlineButtonSx}
            >
              Modo profesor
            </Box>
          )}

          <Box
            component="button"
            onClick={handleSubmit}
            disabled={!canSubmit}
            sx={{
              background: canSubmit ? t.blue : t.surface2,
              color: canSubmit ? "#fff" : t.textMuted,
              border: "none",
              borderRadius: "8px",
              padding: "8px 18px",
              fontSize: "13.5px",
              fontWeight: 700,
              fontFamily: "inherit",
              cursor: canSubmit ? "pointer" : "default",
              transition: "background 0.12s, color 0.12s",
              flexShrink: 0,
            }}
          >
            Entregar
          </Box>
        </Box>

        {/* Body: code editor (left) + tabbed panel (right) */}
        <Box sx={{ flex: 1, display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", md: "minmax(0, 1fr) minmax(0, 1fr)" }, gridTemplateRows: { xs: "minmax(0, 1fr) minmax(0, 1fr)", md: "minmax(0, 1fr)" }, minHeight: 0 }}>
          {/* Left: Monaco editor */}
          <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, background: "#1E1E2E" }}>
            {draftRestored && (
              <Box role="status" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: "8px", px: "14px", py: "6px", background: t.blueBg, flexShrink: 0 }}>
                <Typography sx={{ flex: 1, minWidth: 180, fontSize: "13px", color: t.text }}>Recuperamos el código que no habías entregado.</Typography>
                <Box component="button" onClick={() => setFilesToLoad(startingFiles.current)} sx={outlineButtonSx}>Volver al código inicial</Box>
                <Box component="button" onClick={() => setDraftRestored(false)} sx={outlineButtonSx}>Entendido</Box>
              </Box>
            )}
            <Box sx={{ flex: 1, minHeight: 0 }}>
              <MultipleTabsEditor
                files={files}
                language={activity.language}
                onChange={editFiles}
                filesMetadata={filesMetadata}
                height="100%"
              />
            </Box>
          </Box>

          {/* Right: tabbed panel */}
          <Box sx={{ display: "flex", flexDirection: "column", minHeight: 0, background: t.surface, borderLeft: `1px solid ${t.border}` }}>
            <RightTabBar
              active={activeTab}
              onChange={setActiveTab}
              submissionCount={selectedSub ? 1 : 0}
              historialCount={submissions.length}
              t={t}
            />

            {/* Tab content */}
            <Box sx={{ flex: 1, overflow: "auto", padding: "20px" }}>
              {/* Problema */}
              {activeTab === "problema" && (
                <Box sx={{ ...markdownSx(t), "& p": { fontSize: "14px", lineHeight: 1.7, color: t.text }, "& h1,& h2,& h3": { color: t.text, fontWeight: 700 }, "& code": { fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "12.5px", background: t.surface2, borderRadius: "4px", padding: "1px 5px" }, "& pre": { background: "#1E1E2E", color: "#A6ACCD", borderRadius: "8px", padding: "12px 16px", fontSize: "12.5px", overflow: "auto" }, "& pre code": { background: "none", padding: 0 }, "& li": { fontSize: "14px", color: t.text, lineHeight: 1.7 } }}>
                  {activity.description
                    ? <ReactMarkdown remarkPlugins={[remarkGfm]}>{activity.description}</ReactMarkdown>
                    : <Typography sx={{ fontSize: "14px", color: t.textMuted }}>No hay descripción.</Typography>
                  }
                </Box>
              )}

              {/* Resultados */}
              {activeTab === "resultados" && (
                <Box>
                  {!selectedSub && !isProcessing && (
                    <Typography sx={{ fontSize: "14px", color: t.textMuted }}>
                      {submissions.length === 0
                        ? "Todavía no enviaste ninguna solución."
                        : "El resultado todavía no está listo. Vas a poder verlo en el Historial."}
                    </Typography>
                  )}
                  {isProcessing && (
                    <WaitingForResult sending={submitting} status={liveStatus} slow={slow} t={t} />
                  )}
                  {selectedSub && (
                    <SubmissionDetail
                      key={selectedSub.id}
                      courseId={courseId}
                      submission={selectedSub}
                      onLoad={handleLoadSubmission}
                      action={finalAction}
                    />
                  )}
                </Box>
              )}

              {/* Historial */}
              {activeTab === "historial" && (
                <Box>
                  {submissions.length === 0 && (
                    <Typography sx={{ fontSize: "14px", color: t.textMuted }}>Todavía no enviaste ninguna solución.</Typography>
                  )}
                  {submissions.map((sub) => (
                    <HistorialRow key={sub.id} sub={sub} onSelect={() => handleSelectHistorial(sub)} t={t} />
                  ))}
                </Box>
              )}
            </Box>
          </Box>
        </Box>
      </Box>

      <Dialog open={!!filesToLoad} onClose={() => setFilesToLoad(null)} aria-labelledby="load-code-title" maxWidth="xs" fullWidth>
        <DialogTitle id="load-code-title">¿Reemplazar tu código?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Tenés cambios en el editor que no entregaste. Si los reemplazás, se pierden.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFilesToLoad(null)}>Cancelar</Button>
          <Button onClick={() => filesToLoad && loadFiles(filesToLoad)}>Reemplazar</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmingFinal} onClose={() => setConfirmingFinal(false)} aria-labelledby="final-title" maxWidth="xs" fullWidth>
        <DialogTitle id="final-title">¿Marcar como solución definitiva?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Tus compañeros van a poder ver este código (RPL no les muestra tu nombre) y vos vas a poder ver el de ellos. No se puede cambiar después.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmingFinal(false)}>Cancelar</Button>
          <Button onClick={handleMarkAsFinal} disabled={markingFinal}>Marcar como definitiva</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={!!leavingTo} onClose={() => setLeavingTo(null)} aria-labelledby="leave-title" maxWidth="xs" fullWidth>
        <DialogTitle id="leave-title">¿Salir sin entregar?</DialogTitle>
        <DialogContent>
          <DialogContentText>Tenés cambios en el editor que no entregaste. Si salís, se pierden.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeavingTo(null)}>Seguir editando</Button>
          <Button onClick={() => { const path = leavingTo; setLeavingTo(null); if (path) router.push(path); }}>Salir</Button>
        </DialogActions>
      </Dialog>

      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
      <CustomSnackbar open={!!warning} message={warning} severity="warning" onClose={() => setWarning("")} />
    </>
  );
}
