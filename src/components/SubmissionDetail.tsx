"use client";

import React, { useState } from "react";
import { Box, Typography } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SubmittedCode from "@/components/SubmittedCode";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import { submissionStatus } from "@/utils/submissionStatus";
import type { SubmissionResult } from "@/types";

// ─── Status chip ──────────────────────────────────────────────────────────────

export function StatusChip({ status, t, size = "sm" }: { status: string | null; t: typeof lightTokens; size?: "sm" | "lg" }) {
  const { label, waiting, ...tokens } = submissionStatus(status);
  const bg    = t[tokens.bg];
  const color = t[tokens.color];
  const pad   = size === "lg" ? "5px 14px" : "3px 11px";
  const fs    = size === "lg" ? "13px" : "12px";

  return (
    <Box sx={{ display: "flex", alignItems: "center", gap: "6px", background: bg, color, borderRadius: "20px", padding: pad, fontSize: fs, fontWeight: 600 }}>
      {waiting && (
        <Box sx={{
          width: 7, height: 7, borderRadius: "50%", background: color, flexShrink: 0,
          "@keyframes rpl-pulse": { "0%,100%": { transform: "scale(1)", opacity: 1 }, "50%": { transform: "scale(0.85)", opacity: 0.4 } },
          animation: "rpl-pulse 1.1s ease-in-out infinite",
        }} />
      )}
      {label}
    </Box>
  );
}

// ─── Test result row ──────────────────────────────────────────────────────────

function IOTestRow({ result, defaultOpen, t }: { result: { name: string; test_in: string; expected_output: string; run_output: string }; defaultOpen: boolean; t: typeof lightTokens }) {
  const [open, setOpen] = useState(defaultOpen);
  const passed = result.expected_output === result.run_output;

  return (
    <Box sx={{ borderRadius: "8px", overflow: "hidden", mb: "6px", border: `1px solid ${passed ? t.greenBg : t.redBg}` }}>
      <Box
        component="button"
        onClick={() => setOpen((v) => !v)}
        sx={{
          width: "100%", display: "flex", alignItems: "center", gap: "10px",
          padding: "10px 14px", background: passed ? t.greenBg : t.redBg,
          border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left",
        }}
      >
        <Box sx={{ width: 16, height: 16, borderRadius: "50%", background: passed ? t.green : t.red, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Typography sx={{ color: "#fff", fontSize: "10px", fontWeight: 700, lineHeight: 1 }}>{passed ? "✓" : "✗"}</Typography>
        </Box>
        <Typography sx={{ fontSize: "13px", fontWeight: 600, color: passed ? t.green : t.red, flex: 1 }}>{result.name}</Typography>
        <KeyboardArrowDownIcon sx={{ fontSize: 16, color: passed ? t.green : t.red, transform: open ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform 0.15s" }} />
      </Box>
      {open && (
        <Box sx={{ padding: "12px 14px", background: t.surface }}>
          {result.test_in && (
            <Box sx={{ mb: "10px" }}>
              <Typography sx={{ fontSize: "11px", fontWeight: 700, color: t.textSoft, letterSpacing: "0.4px", textTransform: "uppercase", mb: "4px" }}>Entrada</Typography>
              <Box component="pre" sx={{ m: 0, p: "8px 10px", background: t.surface2, borderRadius: "6px", fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.text, overflow: "auto", whiteSpace: "pre-wrap" }}>
                {result.test_in}
              </Box>
            </Box>
          )}
          {!passed && result.expected_output?.trim() === result.run_output?.trim() && (
            <Typography sx={{ fontSize: "12px", color: t.text, mb: "10px" }}>
              Solo cambian espacios o saltos de línea al principio o al final.
            </Typography>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
            <Box>
              <Typography sx={{ fontSize: "11px", fontWeight: 700, color: t.greenText, letterSpacing: "0.4px", textTransform: "uppercase", mb: "4px" }}>Esperado</Typography>
              <Box component="pre" sx={{ m: 0, p: "8px 10px", background: t.greenBg, borderRadius: "6px", fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.text, overflow: "auto", whiteSpace: "pre-wrap" }}>
                {result.expected_output}
              </Box>
            </Box>
            <Box>
              <Typography sx={{ fontSize: "11px", fontWeight: 700, color: passed ? t.greenText : t.redText, letterSpacing: "0.4px", textTransform: "uppercase", mb: "4px" }}>Obtenido</Typography>
              <Box component="pre" sx={{ m: 0, p: "8px 10px", background: passed ? t.greenBg : t.redBg, borderRadius: "6px", fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.text, overflow: "auto", whiteSpace: "pre-wrap" }}>
                {result.run_output}
              </Box>
            </Box>
          </Box>
        </Box>
      )}
    </Box>
  );
}

function UnitTestRow({ result, t }: { result: { name: string; passed: boolean; error_messages: string | null }; t: typeof lightTokens }) {
  const [open, setOpen] = useState(!result.passed);
  return (
    <Box sx={{ borderRadius: "8px", overflow: "hidden", mb: "6px", border: `1px solid ${result.passed ? t.greenBg : t.redBg}` }}>
      <Box
        component="button"
        onClick={() => setOpen((v) => !v)}
        sx={{ width: "100%", display: "flex", alignItems: "center", gap: "10px", padding: "10px 14px", background: result.passed ? t.greenBg : t.redBg, border: "none", cursor: "pointer", fontFamily: "inherit", textAlign: "left" }}
      >
        <Box sx={{ width: 16, height: 16, borderRadius: "50%", background: result.passed ? t.green : t.red, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Typography sx={{ color: "#fff", fontSize: "10px", fontWeight: 700, lineHeight: 1 }}>{result.passed ? "✓" : "✗"}</Typography>
        </Box>
        <Typography sx={{ fontSize: "13px", fontWeight: 600, color: result.passed ? t.green : t.red, flex: 1 }}>{result.name}</Typography>
        {!result.passed && <KeyboardArrowDownIcon sx={{ fontSize: 16, color: t.red, transform: open ? "rotate(0deg)" : "rotate(-90deg)", transition: "transform 0.15s" }} />}
      </Box>
      {open && result.error_messages && (
        <Box sx={{ padding: "10px 14px", background: t.surface }}>
          <Box component="pre" sx={{ m: 0, fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.redText, whiteSpace: "pre-wrap" }}>
            {result.error_messages}
          </Box>
        </Box>
      )}
    </Box>
  );
}

// ─── Submission ───────────────────────────────────────────────────────────────

type Props = {
  courseId: number;
  submission: SubmissionResult;
  /** Offers to load the code in the editor. */
  onLoad?: (files: Record<string, string>) => void;
  /** Shown next to the status. */
  action?: React.ReactNode;
};

/** A graded submission: what the tests said first, then the runner's log. */
export default function SubmissionDetail({ courseId, submission, onLoad, action }: Props) {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap", mb: "16px" }}>
        <Typography sx={{ fontSize: "12px", color: t.textMuted }}>
          {new Date(submission.submission_date).toLocaleString("es")}
        </Typography>
        <StatusChip status={submission.submission_status} t={t} size="sm" />
        {action}
      </Box>

      <SubmittedCode key={submission.id} courseId={courseId} submission={submission} onLoad={onLoad} />

      {submission.exit_message && submission.exit_message !== "Completed all stages" && (
        <Box sx={{ mb: "12px", p: "10px 12px", background: t.blueBg, borderRadius: "8px" }}>
          <Typography sx={{ fontSize: "13px", color: t.blue }}>{submission.exit_message}</Typography>
        </Box>
      )}

      {/* I/O test rows */}
      {submission.io_tests_run_results?.map((r) => (
        <IOTestRow key={r.id} result={r} defaultOpen={r.expected_output !== r.run_output} t={t} />
      ))}

      {/* Unit test rows */}
      {submission.unit_tests_run_results?.map((r) => (
        <UnitTestRow key={r.id} result={r} t={t} />
      ))}

      {/* AI hint */}
      {submission.ai_hint && (
        <Box sx={{ mt: "16px", background: t.blueBg, border: `1px solid ${t.blue}44`, borderRadius: "9px", padding: "14px 16px" }}>
          <Typography sx={{ fontSize: "12px", fontWeight: 700, color: t.blue, mb: "6px", display: "flex", alignItems: "center", gap: "6px" }}>
            Sugerencia
          </Typography>
          <Typography sx={{ fontSize: "13px", color: t.text, lineHeight: 1.6 }}>
            {submission.ai_hint}
          </Typography>
        </Box>
      )}

      {/* Runner's log */}
      {submission.stderr && (
        <Box sx={{ mb: "12px" }}>
          <Typography sx={{ fontSize: "11px", fontWeight: 700, color: t.redText, textTransform: "uppercase", letterSpacing: "0.4px", mb: "4px" }}>Errores</Typography>
          <Box component="pre" sx={{ m: 0, p: "10px 12px", background: t.redBg, borderRadius: "8px", fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.redText, overflow: "auto", whiteSpace: "pre-wrap" }}>
            {submission.stderr}
          </Box>
        </Box>
      )}
      {submission.stdout && (
        <Box sx={{ mb: "12px" }}>
          <Typography sx={{ fontSize: "11px", fontWeight: 700, color: t.textSoft, textTransform: "uppercase", letterSpacing: "0.4px", mb: "4px" }}>Salida</Typography>
          <Box component="pre" sx={{ m: 0, p: "10px 12px", background: t.surface2, borderRadius: "8px", fontSize: "12px", fontFamily: "var(--font-jetbrains-mono, monospace)", color: t.text, overflow: "auto", whiteSpace: "pre-wrap" }}>
            {submission.stdout}
          </Box>
        </Box>
      )}
    </Box>
  );
}
