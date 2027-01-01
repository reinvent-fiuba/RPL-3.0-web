"use client";

import React, { useState } from "react";
import { Autocomplete, Box, TextField, Typography } from "@mui/material";
import { useRouter } from "next/navigation";
import * as coursesService from "@/services/coursesService";
import type { Course, Student } from "@/types";
import CustomSnackbar from "@/components/CustomSnackbar";
import ImageField from "@/components/ImageField";
import UniversitySelect from "@/components/UniversitySelect";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import { useUserSearch } from "@/utils/useUserSearch";
import { apiErrorText } from "@/utils/apiErrors";

type Person = Pick<Student, "id" | "name" | "surname" | "username">;
const personLabel = (p: Person) => `${p.name} ${p.surname} (${p.username})`;

/** Creates a course, or with `source` a copy of that one: its data, categories and activities. */
export default function NewCourseForm({ source }: { source?: Course }) {
  const router = useRouter();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  // The copy is for another semester, so its name and dates are asked again.
  const [form, setForm] = useState({
    name: source?.name ?? "", university: source?.university ?? "FIUBA", subject_id: source?.subject_id ?? "", semester: "",
    semester_start_date: "", semester_end_date: "", description: source?.description ?? "", img_uri: source?.img_uri ?? "",
  });
  const [admin, setAdmin] = useState<Person | null>(null);
  const [adminQuery, setAdminQuery] = useState("");
  const { users, loading: searching, failed: searchFailed } = useUserSearch(adminQuery);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const setField = (field: keyof typeof form, value: string) => setForm((p) => ({ ...p, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admin) return;
    if (form.semester_end_date <= form.semester_start_date) {
      setError("La fecha de fin tiene que ser posterior a la de inicio");
      return;
    }
    setSaving(true);
    try {
      const data = { ...form, course_admin_user_id: String(admin.id) };
      if (source) await coursesService.clone({ ...data, id: source.id });
      else await coursesService.create(data);
      router.push("/courses");
    } catch (err: unknown) {
      setError(apiErrorText(err, source ? "Error al clonar el curso" : "Error al crear el curso"));
      setSaving(false);
    }
  };

  const labelSx = { display: "block", fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase" as const, letterSpacing: "0.5px", mb: "5px" };
  const inputSx = {
    width: "100%", padding: "8px 11px", fontSize: "14px", fontFamily: "inherit",
    color: t.text, background: t.surface2, border: `1px solid ${t.border}`,
    borderRadius: "7px", outline: "none", boxSizing: "border-box" as const,
    colorScheme: isDark ? "dark" : "light",
    "&:focus": { borderColor: t.blue },
  };
  const buttonSx = { borderRadius: "8px", padding: "9px 20px", fontSize: "14px", fontFamily: "inherit" };

  const input = (field: "name" | "subject_id" | "semester" | "semester_start_date" | "semester_end_date", label: string, props: { type?: string; placeholder?: string } = {}) => (
    <Box>
      <Box component="label" htmlFor={`course-${field}`} sx={labelSx}>{label}</Box>
      <Box component="input" id={`course-${field}`} value={form[field]} required sx={inputSx} {...props}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setField(field, e.target.value)} />
    </Box>
  );

  return (
    <Box
      component="form"
      onSubmit={handleSubmit}
      sx={{ maxWidth: "580px", background: t.surface, border: `1px solid ${t.border}`, borderRadius: "12px", padding: { xs: "16px", sm: "24px" }, display: "flex", flexDirection: "column", gap: "16px" }}
    >
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" }, gap: "14px" }}>
        {input("name", "Nombre del curso")}
        {input("subject_id", "Código de materia")}
        <UniversitySelect university={form.university} onUniversity={(name) => setField("university", name)} labelSx={labelSx} inputSx={inputSx} />
        {input("semester", source ? "Nuevo cuatrimestre" : "Cuatrimestre", { placeholder: "2027-1" })}
        {input("semester_start_date", "Fecha de inicio", { type: "date" })}
        {input("semester_end_date", "Fecha de fin", { type: "date" })}
      </Box>

      <Box>
        <Box component="label" htmlFor="course-admin" sx={labelSx}>Responsable del curso</Box>
        <Autocomplete
          id="course-admin"
          size="small"
          options={users as Person[]}
          value={admin}
          onChange={(_, person) => setAdmin(person)}
          // Only what is typed searches; choosing someone also writes their name in the field.
          onInputChange={(_, text, reason) => setAdminQuery(reason === "input" ? text : "")}
          filterOptions={(found) => found}
          getOptionLabel={personLabel}
          getOptionKey={(p) => p.id}
          isOptionEqualToValue={(a, b) => a.id === b.id}
          loading={searching}
          loadingText="Buscando…"
          noOptionsText={searchFailed ? "No se pudo buscar" : "Nadie coincide"}
          renderInput={(params) => <TextField {...params} required placeholder="Buscá por nombre o usuario" />}
        />
        <Typography sx={{ fontSize: "12.5px", color: t.textMuted, mt: "5px" }}>
          Administra el curso: acepta alumnos, suma docentes y edita las actividades.
        </Typography>
      </Box>

      <Box>
        <Box component="label" htmlFor="course-description" sx={labelSx}>Descripción</Box>
        <Box component="textarea" id="course-description" value={form.description} rows={3} sx={{ ...inputSx, resize: "vertical", lineHeight: 1.5 }}
          onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setField("description", e.target.value)} />
      </Box>

      <Box>
        <Box sx={labelSx}>Imagen (opcional)</Box>
        <ImageField id="course-img" value={form.img_uri} onChange={(url) => setField("img_uri", url)} onUploading={setUploading} />
      </Box>

      <Box sx={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
        <Box component="button" type="submit" disabled={saving || uploading} sx={{ ...buttonSx, background: t.blue, color: "#fff", border: "none", fontWeight: 700, cursor: saving || uploading ? "default" : "pointer", opacity: saving || uploading ? 0.7 : 1 }}>
          {source ? (saving ? "Clonando…" : "Clonar curso") : saving ? "Creando…" : "Crear curso"}
        </Box>
        <Box component="button" type="button" onClick={() => router.back()} sx={{ ...buttonSx, background: "none", border: `1px solid ${t.border}`, fontWeight: 600, color: t.textMuted, cursor: "pointer", "&:hover": { background: t.surface2 } }}>
          Cancelar
        </Box>
      </Box>
      {source && saving && (
        <Typography role="status" sx={{ fontSize: "13px", color: t.textMuted }}>Un curso con muchas actividades puede tardar un par de minutos. No cierres esta página.</Typography>
      )}

      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
    </Box>
  );
}
