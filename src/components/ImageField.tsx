"use client";

import React, { useState } from "react";
import { Box, Typography } from "@mui/material";
import { useThemeMode } from "@/theme/ThemeProvider";
import { lightTokens, darkTokens } from "@/theme/tokens";
import * as cloudinaryService from "@/services/cloudinaryService";

/** Uploads an image and gives its address. Saving before `onUploading(false)` would leave the image out. */
export default function ImageField({ id, value, onChange, onUploading }: { id: string; value: string; onChange: (url: string) => void; onUploading?: (uploading: boolean) => void }) {
  const { isDark } = useThemeMode();
  const t = isDark ? darkTokens : lightTokens;
  const [uploading, setUploading] = useState(false);
  const [failed, setFailed] = useState(false);

  const upload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    onUploading?.(true);
    setFailed(false);
    try { onChange(await cloudinaryService.uploadImage(file)); }
    catch { setFailed(true); }
    finally { setUploading(false); onUploading?.(false); }
  };

  const buttonSx = {
    background: t.surface2, border: `1px solid ${t.border}`, borderRadius: "7px", padding: "7px 12px", fontSize: "13px",
    fontWeight: 600, fontFamily: "inherit", color: t.text, cursor: "pointer", "&:hover": { background: t.border },
  };
  return (
    <Box>
      <Box sx={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap" }}>
        {value && <Box component="img" src={value} alt="Imagen del curso" sx={{ width: 120, height: 68, objectFit: "cover", borderRadius: "7px", border: `1px solid ${t.border}` }} />}
        <Box component="label" htmlFor={id} sx={{ ...buttonSx, "&:focus-within": { borderColor: t.blue } }}>
          {uploading ? "Subiendo…" : value ? "Cambiar imagen" : "Subir imagen"}
          <Box
            component="input" type="file" accept="image/*" id={id} disabled={uploading} onChange={upload}
            sx={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
          />
        </Box>
        {value && !uploading && <Box component="button" type="button" onClick={() => onChange("")} sx={buttonSx}>Quitar</Box>}
      </Box>
      {failed && <Typography role="alert" sx={{ fontSize: "13px", color: t.redText, mt: "6px" }}>No se pudo subir la imagen. Probá de nuevo.</Typography>}
    </Box>
  );
}
