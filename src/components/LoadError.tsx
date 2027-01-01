"use client";

import React from "react";
import { Box, Button, Typography } from "@mui/material";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

/** Instead of a list that didn't load, which would look like an empty one. */
export default function LoadError({ what, error, onRetry }: { what: string; error: unknown; onRetry: () => void }) {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const refused = (error as { status?: number } | null)?.status === 403;
  return (
    <Box role="alert" sx={{ textAlign: "center", py: 6 }}>
      <Typography sx={{ fontSize: "15px", color: t.text, mb: "12px" }}>
        {refused ? `No tenés permiso para ver ${what} de este curso.` : `No se pudo cargar ${what}.`}
      </Typography>
      {!refused && <Button variant="outlined" onClick={onRetry}>Reintentar</Button>}
    </Box>
  );
}
