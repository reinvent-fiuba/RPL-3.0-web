"use client";

import React, { useState } from "react";
import { Box, Typography } from "@mui/material";
import NextLink from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { trackEvent } from "@/lib/analytics";
import * as authService from "@/services/authenticationService";
import UniversitySelect from "@/components/UniversitySelect";
import CustomSnackbar from "@/components/CustomSnackbar";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import { apiErrorText } from "@/utils/apiErrors";

function FieldLabel({ children, htmlFor }: { children: React.ReactNode; htmlFor: string }) {
  return (
    <Box component="label" htmlFor={htmlFor} sx={{ display: "block", fontSize: "11px", fontWeight: 700, letterSpacing: "0.4px", textTransform: "uppercase", mb: "6px" }}>
      {children}
    </Box>
  );
}

function StyledInput({ id, type = "text", autoComplete, value, onChange, placeholder, required, autoFocus, t }: {
  id: string; type?: string; autoComplete?: string; value: string; onChange: (v: string) => void;
  placeholder?: string; required?: boolean; autoFocus?: boolean; t: typeof lightTokens;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <Box
      component="input"
      id={id}
      type={type}
      autoComplete={autoComplete}
      value={value}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)}
      placeholder={placeholder}
      required={required}
      autoFocus={autoFocus}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      sx={{
        display: "block", width: "100%", padding: "9px 12px", fontSize: "14px",
        fontFamily: "inherit", color: t.text, background: t.surface2,
        border: `1.5px solid ${focused ? t.blue : t.border}`, borderRadius: "7px",
        outline: "none", transition: "border-color 0.12s", boxSizing: "border-box",
        "&::placeholder": { color: t.textSoft },
      }}
    />
  );
}

export default function SignupPage() {
  const [form, setForm] = useState({
    name: "", surname: "", student_id: "", email: "",
    username: "", password: "", university: "", degree: "",
  });
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const set = (field: string) => (v: string) => setForm((p) => ({ ...p, [field]: v }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // The same rules as the users API.
    if (!/^[a-zA-Z0-9_-]{3,50}$/.test(form.username)) {
      setError("El usuario tiene que tener entre 3 y 50 caracteres: letras sin acentos, números, guiones y guiones bajos.");
      return;
    }
    if (form.password.length < 5) {
      setError("La contraseña tiene que tener al menos 5 caracteres.");
      return;
    }
    setError("");
    setLoading(true);
    try {
      await authService.signup(form);
      trackEvent("sign_up", { method: "password" });
      setSuccess(true);
      setTimeout(() => router.push("/login"), 3000);
    } catch (err: unknown) {
      setError(apiErrorText(err, "Error al crear la cuenta"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "24px" }}>
      {/* Logo + wordmark */}
      <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "12px" }}>
        <Image src={isDark ? "/logo_white_large.png" : "/logo_large.png"} alt="RPL" width={157} height={48} priority />
        <Box sx={{ textAlign: "center" }}>
          <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px" }}>Creá tu cuenta</Typography>
        </Box>
      </Box>

      {/* Card */}
      <Box sx={{ width: "100%", maxWidth: "480px", background: t.surface, border: `1px solid ${t.border}`, borderRadius: "14px", padding: "28px 28px 24px" }}>
        {success ? (
          <Box sx={{ textAlign: "center", py: "16px" }}>
            <Typography sx={{ fontSize: "16px", fontWeight: 700, color: t.green, mb: "8px" }}>¡Cuenta creada!</Typography>
            <Typography sx={{ fontSize: "14px", color: t.textMuted }}>Revisá tu email para validar tu cuenta. Redirigiendo al login…</Typography>
          </Box>
        ) : (
          <Box component="form" onSubmit={handleSubmit} sx={{ display: "flex", flexDirection: "column", gap: "14px" }}>
            {error && (
              <Box sx={{ background: t.redBg, color: t.red, borderRadius: "8px", padding: "10px 14px", fontSize: "13px", fontWeight: 500 }}>
                {error}
              </Box>
            )}

            <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <Box><FieldLabel htmlFor="signup-name">Nombre</FieldLabel><StyledInput id="signup-name" autoComplete="given-name" value={form.name} onChange={set("name")} required autoFocus t={t} /></Box>
              <Box><FieldLabel htmlFor="signup-surname">Apellido</FieldLabel><StyledInput id="signup-surname" autoComplete="family-name" value={form.surname} onChange={set("surname")} required t={t} /></Box>
              <Box><FieldLabel htmlFor="signup-student_id">Padrón</FieldLabel><StyledInput id="signup-student_id" value={form.student_id} onChange={set("student_id")} required t={t} /></Box>
              <Box><FieldLabel htmlFor="signup-email">Email</FieldLabel><StyledInput id="signup-email" autoComplete="email" type="email" value={form.email} onChange={set("email")} required t={t} /></Box>
              <Box><FieldLabel htmlFor="signup-username">Usuario</FieldLabel><StyledInput id="signup-username" autoComplete="username" value={form.username} onChange={set("username")} required t={t} /></Box>
              <Box><FieldLabel htmlFor="signup-password">Contraseña</FieldLabel><StyledInput id="signup-password" autoComplete="new-password" type="password" value={form.password} onChange={set("password")} required t={t} /></Box>
              <UniversitySelect
                university={form.university} onUniversity={set("university")}
                degree={form.degree} onDegree={set("degree")}
                labelSx={{ display: "block", fontSize: "11px", fontWeight: 700, letterSpacing: "0.4px", textTransform: "uppercase", mb: "6px" }}
                inputSx={{
                  display: "block", width: "100%", padding: "9px 12px", fontSize: "14px", fontFamily: "inherit", color: t.text,
                  background: t.surface2, border: `1.5px solid ${t.border}`, borderRadius: "7px", outline: "none", boxSizing: "border-box",
                  "&:focus": { borderColor: t.blue },
                }}
              />
            </Box>

            <Box
              component="button"
              type="submit"
              disabled={loading}
              sx={{
                width: "100%", padding: "11px 0", fontSize: "14px", fontWeight: 700,
                fontFamily: "inherit", letterSpacing: "0.1px",
                background: loading ? t.surface2 : t.blue,
                color: loading ? t.textMuted : "#fff",
                border: "none", borderRadius: "9px",
                cursor: loading ? "default" : "pointer",
                transition: "background 0.12s, color 0.12s", mt: "4px",
              }}
            >
              {loading ? "Creando cuenta…" : "Crear cuenta"}
            </Box>
          </Box>
        )}

        <Box sx={{ display: "flex", justifyContent: "center", mt: "20px" }}>
          <Box
            component={NextLink}
            href="/login"
            sx={{ fontSize: "13px", color: t.blue, textDecoration: "none", "&:hover": { textDecoration: "underline" } }}
          >
            ¿Ya tenés cuenta? Ingresá
          </Box>
        </Box>
      </Box>

      <Typography sx={{ fontSize: "12px", color: t.textSoft, textAlign: "center" }}>
        Facultad de Ingeniería · Universidad de Buenos Aires
      </Typography>

      <CustomSnackbar open={!!error} message={error} severity="error" onClose={() => setError("")} />
    </Box>
  );
}
