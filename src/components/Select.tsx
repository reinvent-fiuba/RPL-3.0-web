"use client";

import React from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

type Props = Omit<React.SelectHTMLAttributes<HTMLSelectElement>, "color"> & { sx?: SxProps<Theme> };

/** A native select with its own arrow: browsers put theirs against the border, whatever the padding. */
export default function Select({ sx = [], ...props }: Props) {
  const { isDark } = useThemeMode();
  const color = encodeURIComponent((isDark ? darkTokens : lightTokens).textMuted);
  const arrow = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' fill='none' stroke='${color}' stroke-width='1.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m1 1 4 4 4-4'/%3E%3C/svg%3E")`;
  return (
    <Box
      component="select"
      {...props}
      sx={[
        ...(Array.isArray(sx) ? sx : [sx]),
        // Last, because "background" and "padding" in sx would undo it.
        { appearance: "none", backgroundImage: arrow, backgroundRepeat: "no-repeat", backgroundPosition: "right 11px center", paddingRight: "30px" },
      ]}
    />
  );
}
