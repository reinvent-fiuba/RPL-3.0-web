"use client";

import React from "react";
import { Box, Typography } from "@mui/material";
import NewCourseForm from "@/components/NewCourseForm";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

export default function CreateCoursePage() {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  return (
    <Box>
      <Typography component="h1" sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
        Nuevo curso
      </Typography>
      <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px", mb: "24px" }}>Completá los datos del curso</Typography>
      <NewCourseForm />
    </Box>
  );
}
