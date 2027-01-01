"use client";

import React from "react";
import { Box } from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import { usePathname } from "next/navigation";
import { useAppState } from "@/lib/state";
import { feedbackFormUrl } from "@/utils/feedbackForm";

type Props = { children: React.ReactNode; sx?: SxProps<Theme>; "aria-label"?: string };

/** Opens the feedback form in a new tab. Shows nothing where the form is not configured. */
export default function FeedbackLink({ children, ...props }: Props) {
  const pathname = usePathname(); // no query string, which can carry tokens
  const state = useAppState();
  const template = process.env.NEXT_PUBLIC_FEEDBACK_FORM_URL;
  if (!template) return null;

  const username = (state.profile as { username?: string } | null | undefined)?.username;
  // Google Analytics records the address of the links to other sites, so the username isn't in it.
  const openWithUsername = (e: React.MouseEvent) => {
    e.preventDefault();
    window.open(feedbackFormUrl(template, pathname, username), "_blank", "noopener,noreferrer");
  };
  return (
    <Box component="a" href={feedbackFormUrl(template, pathname)} onClick={openWithUsername} target="_blank" rel="noopener noreferrer" {...props}>
      {children}
    </Box>
  );
}
