"use client";

import React, { useState, useEffect } from "react";
import {
  Box, Typography, CircularProgress, Switch, Dialog, DialogTitle, DialogContent,
  DialogContentText, DialogActions,
} from "@mui/material";
import { useParams, useRouter } from "next/navigation";
import { useAppState } from "@/lib/state";
import * as coursesService from "@/services/coursesService";
import ImageField from "@/components/ImageField";
import UniversitySelect from "@/components/UniversitySelect";
import CustomSnackbar from "@/components/CustomSnackbar";
import LoadError from "@/components/LoadError";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import CheckIcon from "@mui/icons-material/Check";
import WarningAmberIcon from "@mui/icons-material/WarningAmber";
import type { Course } from "@/types";
import { apiErrorText } from "@/utils/apiErrors";

type CourseForm = {
  name: string;
  university: string;
  subject_id: string;
  description: string;
  semester: string;
  semester_start_date: string;
  semester_end_date: string;
  img_uri: string;
  /** Shown as "Curso terminado"; sent to the API as active = !finished. */
  finished: boolean;
  /** Shown as "Marcar para eliminar"; the course is hard-deleted in a later maintenance. */
  deleted: boolean;
};

const EMPTY_FORM: CourseForm = {
  name: "", university: "", subject_id: "", description: "", semester: "",
  semester_start_date: "", semester_end_date: "", img_uri: "", finished: false, deleted: false,
};

function toForm(c: Course): CourseForm {
  return {
    name: c.name,
    university: c.university,
    subject_id: c.subject_id || "",
    description: c.description || "",
    semester: c.semester,
    semester_start_date: c.semester_start_date,
    semester_end_date: c.semester_end_date,
    img_uri: c.img_uri || "",
    finished: !c.active,
    deleted: !!c.deleted,
  };
}

// The API's update is a full replacement: name, university, subject_id, semester and both
// dates are required, so every save sends all of them.
function toUpdateRequest(f: CourseForm) {
  return {
    name: f.name,
    university: f.university,
    subject_id: f.subject_id,
    description: f.description,
    semester: f.semester,
    semester_start_date: f.semester_start_date,
    semester_end_date: f.semester_end_date,
    // Empty removes it; the API takes null as "no change".
    img_uri: f.img_uri,
    active: !f.finished,
    deleted: f.deleted,
  };
}

export default function EditCoursePage() {
  const params = useParams();
  const courseId = Number(params.courseId);
  const router = useRouter();
  const state = useAppState();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const [form, setForm] = useState<CourseForm>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState("");
  const [loadError, setLoadError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [confirming, setConfirming] = useState<"finished" | "deleted" | null>(null);

  useEffect(() => {
    setLoading(true);
    setLoadError(null);
    coursesService.get(courseId)
      .then((c) => setForm(toForm(c)))
      .catch(setLoadError)
      .finally(() => setLoading(false));
  }, [courseId, attempt]);

  const set = (field: keyof CourseForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((p) => ({ ...p, [field]: e.target.value }));

  // Turning either switch on asks for confirmation first; turning it off doesn't.
  const toggle = (field: "finished" | "deleted") => () => {
    if (form[field]) setForm((p) => ({ ...p, [field]: false }));
    else setConfirming(field);
  };

  const confirm = () => {
    if (confirming) setForm((p) => ({ ...p, [confirming]: true }));
    setConfirming(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveState("saving");
    try {
      const saved = await coursesService.edit(courseId, toUpdateRequest(form));
      if (saved) {
        setForm(toForm(saved as Course));
        state.set("course", saved); // the menu shows its name
      }
      setSaveState("saved");
      setTimeout(() => setSaveState("idle"), 2000);
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al guardar"));
      setSaveState("idle");
    }
  };

  // An empty form would replace the course's data.
  if (loadError) return <LoadError what="el curso" error={loadError} onRetry={() => setAttempt((n) => n + 1)} />;
  if (loading) return <Box sx={{ display: "flex", justifyContent: "center", pt: 8 }}><CircularProgress sx={{ color: t.blue }} /></Box>;

  const labelSx = { display: "block", fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase" as const, letterSpacing: "0.5px", mb: "5px" };
  const inputSx = {
    width: "100%", padding: "8px 11px", fontSize: "14px", fontFamily: "inherit",
    color: t.text, background: t.surface2, border: `1px solid ${t.border}`,
    borderRadius: "7px", outline: "none", boxSizing: "border-box" as const,
    colorScheme: isDark ? "dark" : "light",
    "&:focus": { borderColor: t.blue },
  };
  const twoColumns = { display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: "14px" };

  const field = (id: string, label: string, input: React.ReactNode) => (
    <Box>
      <Box component="label" htmlFor={id} sx={labelSx}>{label}</Box>
      {input}
    </Box>
  );

  const switchRow = (id: "finished" | "deleted", label: string, hint: string, danger = false) => (
    <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" }}>
      <Box>
        <Box component="label" htmlFor={`course-${id}`} sx={{ fontSize: "14px", fontWeight: 600, color: danger && form[id] ? t.red : t.text, cursor: "pointer" }}>
          {label}
        </Box>
        <Typography sx={{ fontSize: "12.5px", color: t.textMuted, mt: "2px" }}>{hint}</Typography>
      </Box>
      <Switch
        id={`course-${id}`}
        checked={form[id]}
        onChange={toggle(id)}
        color={danger ? "error" : "primary"}
      />
    </Box>
  );

  return (
    <Box>
      <Box sx={{ mb: "24px" }}>
        <Typography sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
          Editar curso
        </Typography>
        <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px" }}>Modificá los datos del curso</Typography>
      </Box>

      <Box
        component="form"
        onSubmit={handleSubmit}
        sx={{ maxWidth: "580px", background: t.surface, border: `1px solid ${t.border}`, borderRadius: "12px", padding: { xs: "16px", sm: "24px" }, display: "flex", flexDirection: "column", gap: "16px" }}
      >
        {field("course-name", "Nombre",
          <Box component="input" id="course-name" value={form.name} onChange={set("name")} required autoFocus sx={inputSx} />)}

        {field("course-description", "Descripción",
          <Box component="textarea" id="course-description" value={form.description} onChange={set("description")} rows={3} sx={{ ...inputSx, resize: "vertical", lineHeight: 1.5 }} />)}

        <UniversitySelect university={form.university} onUniversity={(university) => setForm((p) => ({ ...p, university }))} labelSx={labelSx} inputSx={inputSx} />

        <Box sx={twoColumns}>
          {field("course-subject-id", "Código de materia",
            <Box component="input" id="course-subject-id" value={form.subject_id} onChange={set("subject_id")} required sx={inputSx} />)}
          {field("course-semester", "Cuatrimestre",
            <Box component="input" id="course-semester" value={form.semester} onChange={set("semester")} required sx={inputSx} />)}
        </Box>

        <Box sx={twoColumns}>
          {field("course-start", "Inicio del cuatrimestre",
            <Box component="input" type="date" id="course-start" value={form.semester_start_date} onChange={set("semester_start_date")} required sx={inputSx} />)}
          {field("course-end", "Fin del cuatrimestre",
            <Box component="input" type="date" id="course-end" value={form.semester_end_date} onChange={set("semester_end_date")} required sx={inputSx} />)}
        </Box>

        <Box>
          <Box sx={labelSx}>Imagen (opcional)</Box>
          <ImageField id="course-img" value={form.img_uri} onChange={(url) => setForm((p) => ({ ...p, img_uri: url }))} onUploading={setUploading} />
        </Box>

        <Box sx={{ display: "flex", flexDirection: "column", gap: "12px", borderTop: `1px solid ${t.border}`, pt: "16px" }}>
          {switchRow("finished", "Curso terminado", "Se muestra como finalizado y deja de ofrecerse para inscribirse.")}
          {switchRow("deleted", "Marcar para eliminar", "Se borra definitivamente en un mantenimiento futuro.", true)}
        </Box>

        <Box sx={{ display: "flex", gap: "10px", mt: "4px", flexWrap: "wrap" }}>
          <Box
            component="button"
            type="submit"
            disabled={saveState === "saving" || uploading}
            sx={{
              display: "flex", alignItems: "center", gap: "6px",
              background: saveState === "saved" ? t.greenBg : t.blue,
              color: saveState === "saved" ? t.green : "#fff",
              border: "none", borderRadius: "8px", padding: "9px 20px",
              fontSize: "14px", fontWeight: 700, fontFamily: "inherit",
              cursor: saveState === "saving" ? "default" : "pointer",
              opacity: saveState === "saving" || uploading ? 0.7 : 1,
              transition: "background 0.15s, color 0.15s",
            }}
          >
            {saveState === "saved" ? <><CheckIcon sx={{ fontSize: 15 }} /> Guardado</> : saveState === "saving" ? "Guardando…" : "Guardar cambios"}
          </Box>
          <Box
            component="button"
            type="button"
            onClick={() => router.back()}
            sx={{ background: "none", border: `1px solid ${t.border}`, borderRadius: "8px", padding: "9px 20px", fontSize: "14px", fontWeight: 600, fontFamily: "inherit", color: t.textMuted, cursor: "pointer", "&:hover": { background: t.surface2 } }}
          >
            Volver
          </Box>
        </Box>
      </Box>

      <Dialog open={confirming === "finished"} onClose={() => setConfirming(null)} aria-labelledby="finish-confirm-title" maxWidth="xs" fullWidth>
        <DialogTitle id="finish-confirm-title">Confirmar curso terminado</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Al guardar con esta opción activada, el curso se mostrará como finalizado y ya no se ofrecerá para inscribirse. ¿Confirmás?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Box component="button" type="button" onClick={() => setConfirming(null)} sx={dialogButtonSx(t, false)}>Cancelar</Box>
          <Box component="button" type="button" onClick={confirm} autoFocus sx={dialogButtonSx(t, true)}>Confirmar</Box>
        </DialogActions>
      </Dialog>

      <Dialog open={confirming === "deleted"} onClose={() => setConfirming(null)} aria-labelledby="delete-confirm-title" maxWidth="xs" fullWidth>
        <DialogTitle id="delete-confirm-title" sx={{ display: "flex", alignItems: "center", gap: "8px", color: t.red }}>
          <WarningAmberIcon /> Marcar para eliminar
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            ADVERTENCIA: si guardás con esta opción activada, el curso se marcará para eliminación y será borrado en un futuro mantenimiento del sistema. Una vez eliminado, el curso NO podrá ser recuperado. ¿Confirmás que querés marcar este curso para eliminación?
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Box component="button" type="button" onClick={() => setConfirming(null)} sx={dialogButtonSx(t, false)}>Cancelar</Box>
          <Box component="button" type="button" onClick={confirm} sx={dialogButtonSx(t, true, true)}>Marcar para eliminar</Box>
        </DialogActions>
      </Dialog>

      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
    </Box>
  );
}

function dialogButtonSx(t: typeof lightTokens, primary: boolean, danger = false) {
  return primary
    ? { background: danger ? t.red : t.blue, color: "#fff", border: "none", borderRadius: "7px", padding: "7px 16px", fontSize: "13px", fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }
    : { background: "none", border: `1px solid ${t.border}`, borderRadius: "7px", padding: "7px 14px", fontSize: "13px", fontFamily: "inherit", color: t.text, cursor: "pointer" };
}
