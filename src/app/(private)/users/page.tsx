"use client";

import React, { useState } from "react";
import { Box, Typography } from "@mui/material";
import SearchIcon from "@mui/icons-material/Search";
import { MAX_USERS_FOUND } from "@/services/usersService";
import { useUserSearch } from "@/utils/useUserSearch";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";

const AVATAR_COLORS = ["#005BAA", "#16A34A", "#C47F00", "#DC2626", "#7C3AED"];

function Avatar({ name }: { name: string }) {
  const color = AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  return (
    <Box sx={{
      width: 30, height: 30, borderRadius: "50%", background: `${color}22`, color,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: "11px", fontWeight: 700, flexShrink: 0,
    }}>
      {name[0]?.toUpperCase()}
    </Box>
  );
}

export default function UsersPage() {
  const [search, setSearch] = useState("");
  const { users, loading, failed } = useUserSearch(search);
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;

  const headSx = {
    fontSize: "11px", fontWeight: 700, color: t.textMuted, textTransform: "uppercase" as const,
    letterSpacing: "0.6px", padding: "10px 14px", background: t.surface2,
    borderBottom: `1px solid ${t.border}`, textAlign: "left" as const,
  };
  const cellSx = { fontSize: "13px", color: t.text, padding: "10px 14px", borderBottom: `1px solid ${t.border}` };

  return (
    <Box>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", mb: "24px" }}>
        <Box>
          <Typography sx={{ fontSize: "26px", fontWeight: 800, letterSpacing: "-0.8px", color: t.text, lineHeight: 1.1 }}>
            Usuarios
          </Typography>
          <Typography sx={{ fontSize: "14px", color: t.textMuted, mt: "4px" }}>
            {users.length >= MAX_USERS_FOUND
              ? `Se muestran ${users.length}. Buscá por nombre o usuario para encontrar a alguien más.`
              : `${users.length} usuario${users.length !== 1 ? "s" : ""}`}
          </Typography>
        </Box>

        {/* Search */}
        <Box sx={{ position: "relative" }}>
          <SearchIcon sx={{ position: "absolute", left: "10px", top: "50%", transform: "translateY(-50%)", fontSize: 16, color: t.textSoft }} />
          <Box
            component="input"
            value={search}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            type="search"
            aria-label="Buscar usuarios"
            placeholder="Nombre o usuario"
            sx={{
              padding: "8px 12px 8px 32px", fontSize: "13px", fontFamily: "inherit",
              color: t.text, background: t.surface2, border: `1px solid ${t.border}`,
              borderRadius: "8px", outline: "none", width: "240px",
              "&:focus": { borderColor: t.blue },
            }}
          />
        </Box>
      </Box>

      <Box sx={{ border: `1px solid ${t.border}`, borderRadius: "10px", overflowX: "auto", opacity: loading ? 0.6 : 1 }}>
        <Box component="table" sx={{ width: "100%", borderCollapse: "collapse" }}>
          <Box component="thead">
            <Box component="tr">
              <Box component="th" sx={{ ...headSx, width: "44px" }} />
              <Box component="th" sx={headSx}>Nombre</Box>
              <Box component="th" sx={headSx}>Usuario</Box>
              <Box component="th" sx={headSx}>Email</Box>
              <Box component="th" sx={headSx}>Padrón</Box>
              <Box component="th" sx={headSx}>Universidad</Box>
              <Box component="th" sx={headSx}>Carrera</Box>
            </Box>
          </Box>
          <Box component="tbody">
            {users.length === 0 ? (
              <Box component="tr">
                <Box component="td" colSpan={7} sx={{ ...cellSx, textAlign: "center", color: t.textMuted, py: "32px", borderBottom: "none" }}>
                  {loading ? "Buscando…" : failed ? "No se pudieron cargar los usuarios" : "No se encontraron usuarios"}
                </Box>
              </Box>
            ) : users.map((user) => (
              <Box component="tr" key={user.id} sx={{ "&:last-child td": { borderBottom: "none" } }}>
                <Box component="td" sx={{ ...cellSx, py: "8px" }}><Avatar name={user.name} /></Box>
                <Box component="td" sx={{ ...cellSx, fontWeight: 500 }}>{user.name} {user.surname}</Box>
                <Box component="td" sx={{ ...cellSx, color: t.textMuted, fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "12px" }}>{user.username}</Box>
                <Box component="td" sx={{ ...cellSx, color: t.textMuted }}>{user.email}</Box>
                <Box component="td" sx={{ ...cellSx, color: t.textMuted }}>{user.student_id}</Box>
                <Box component="td" sx={{ ...cellSx, color: t.textMuted }}>{user.university}</Box>
                <Box component="td" sx={{ ...cellSx, color: t.textMuted }}>{user.degree}</Box>
              </Box>
            ))}
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
