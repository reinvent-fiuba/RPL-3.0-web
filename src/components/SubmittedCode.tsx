"use client";

import React, { useEffect, useState } from "react";
import { Box, Typography, CircularProgress } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import MultipleTabsEditor from "@/components/MultipleTabsEditor";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as submissionsService from "@/services/submissionsService";
import type { SubmissionResult } from "@/types";

type Props = {
  courseId: number;
  submission: SubmissionResult;
  /** Without it the code can only be read. */
  onLoad?: (files: Record<string, string>) => void;
};

/** The code sent in a submission, fetched when the student opens it. */
export default function SubmittedCode({ courseId, submission, onLoad }: Props) {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const [open, setOpen] = useState(false);
  const [files, setFiles] = useState<Record<string, string> | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open || files) return;
    let stale = false;
    setFailed(false);
    submissionsService
      .getSubmittedCode(courseId, submission.submission_rplfile_id)
      .then((code) => { if (!stale) setFiles(code); })
      .catch(() => { if (!stale) setFailed(true); });
    return () => { stale = true; };
  }, [open, files, courseId, submission.submission_rplfile_id]);

  return (
    <Box sx={{ border: `1px solid ${t.border}`, borderRadius: "9px", mb: "16px", overflow: "hidden" }}>
      <Box
        component="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        sx={{
          width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
          background: t.surface2, color: t.text, border: "none", padding: "10px 14px",
          fontSize: "13px", fontWeight: 600, fontFamily: "inherit", cursor: "pointer",
        }}
      >
        Código entregado
        <KeyboardArrowDownIcon sx={{ fontSize: 18, color: t.textMuted, transform: open ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
      </Box>

      {open && (
        <Box sx={{ padding: "12px 14px" }}>
          {failed && (
            <Typography sx={{ fontSize: "13px", color: t.redText }}>No se pudo cargar el código. Cerrá y volvé a abrir para reintentar.</Typography>
          )}
          {!files && !failed && <CircularProgress size={20} sx={{ color: t.blue }} />}
          {files && (
            <>
              <MultipleTabsEditor files={files} language={submission.activity_language} readOnly height="280px" />
              {onLoad && <Box
                component="button"
                onClick={() => onLoad(files)}
                sx={{
                  mt: "12px", background: "none", color: t.blue, border: `1px solid ${t.blue}`, borderRadius: "7px",
                  padding: "7px 14px", fontSize: "13px", fontWeight: 700, fontFamily: "inherit", cursor: "pointer",
                  "&:hover": { background: t.blueBg },
                }}
              >
                Cargar en el editor
              </Box>}
            </>
          )}
        </Box>
      )}
    </Box>
  );
}
