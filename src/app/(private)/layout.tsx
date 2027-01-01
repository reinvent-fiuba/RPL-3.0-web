"use client";

import React, { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { endSession } from "@/lib/session";
import { useAppState } from "@/lib/state";
import { Box, useMediaQuery } from "@mui/material";
import TopBar from "@/components/TopBar";
import LoadError from "@/components/LoadError";
import SideBar from "@/components/SideBar";
import * as authService from "@/services/authenticationService";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  const state = useAppState();
  const router = useRouter();
  const pathname = usePathname();
  const { isDark } = useThemeMode();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  // On a phone the menu goes over the page, so it has to get out of the way.
  const isNarrow = useMediaQuery("(max-width: 899.95px)");
  const [profileError, setProfileError] = useState<unknown>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);

  // Show sidebar on course-specific pages (path: /courses/:courseId/...)
  const pathParts = pathname.split("/");
  const hasSidebar =
    pathParts[1] === "courses" &&
    !!pathParts[2] &&
    /^\d+$/.test(pathParts[2]);

  const t = isDark ? darkTokens : lightTokens;

  useEffect(() => {
    if (!state.hydrated) return;
    if (!state.token) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
      return;
    }
    if (!state.profile) {
      setProfileError(null);
      authService
        .getProfile()
        .then((p) => state.set("profile", p))
        .catch((e) => {
          // The account no longer exists. An expired session is handled where the requests are made.
          if (e?.status === 404) endSession();
          else setProfileError(e);
        });
    }
  }, [state.hydrated, state.token, profileAttempt]);

  // Close sidebar when leaving a course context
  useEffect(() => {
    if (!hasSidebar) setSidebarOpen(false);
  }, [hasSidebar]);

  if (!state.hydrated || !state.token) return null;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: t.bg, transition: "background-color 0.2s" }}>
      <TopBar
        onMenuClick={() => setSidebarOpen((v) => !v)}
        showMenu={hasSidebar}
        courseId={hasSidebar ? Number(pathParts[2]) : undefined}
      />

      {hasSidebar && (
        <SideBar
          open={sidebarOpen}
          permissions={(state.permissions as string[]) || []}
          onNavigate={() => { if (isNarrow) setSidebarOpen(false); }}
        />
      )}
      {hasSidebar && sidebarOpen && isNarrow && (
        <Box
          data-testid="menu-backdrop"
          onClick={() => setSidebarOpen(false)}
          sx={{ position: "fixed", inset: "54px 0 0 0", zIndex: 89, background: "rgba(0,0,0,0.35)" }}
        />
      )}

      <Box
        component="main"
        sx={{
          paddingTop: "54px",
          paddingLeft: hasSidebar && sidebarOpen && !isNarrow ? "220px" : "0px",
          transition: "padding-left 0.22s cubic-bezier(0.4,0,0.2,1)",
        }}
      >
        <Box
          sx={{
            padding: "28px 28px 48px",
            maxWidth: "1160px",
            margin: "0 auto",
          }}
        >
          {profileError && !state.profile
            ? <LoadError what="tu perfil" error={profileError} onRetry={() => setProfileAttempt((n) => n + 1)} />
            : children}
        </Box>
      </Box>
    </Box>
  );
}
