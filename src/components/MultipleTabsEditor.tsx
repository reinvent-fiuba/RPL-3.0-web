"use client";

import React, { useState } from "react";
import { Box, Tabs, Tab, IconButton, TextField, Button, Stack } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";
import EditIcon from "@mui/icons-material/Edit";
import MonacoEditor from "./MonacoEditor";
import ConfirmDialog, { type Question } from "./ConfirmDialog";
import { getMonacoLanguage, getFileExtension } from "@/utils/constants";
import { withNames } from "@/utils/files";
import type { FileDisplayMode } from "@/types";

type Props = {
  files: Record<string, string>;
  language: string;
  readOnly?: boolean;
  onChange?: (files: Record<string, string>) => void;
  /** For what is kept about each file by its name. `onChange` is called too. */
  onRename?: (from: string, to: string) => void;
  filesMetadata?: Record<string, { display: FileDisplayMode }>;
  height?: string;
};

export default function MultipleTabsEditor({ files, language, readOnly = false, onChange, onRename, filesMetadata, height = "500px" }: Props) {
  const fileNames = Object.keys(files);
  const [activeTab, setActiveTab] = useState(0);
  const [newFileName, setNewFileName] = useState("");
  // What the name being written is for: a new file, or the one that has this name.
  const [naming, setNaming] = useState<{ file?: string } | null>(null);
  const [question, setQuestion] = useState<Question | null>(null);
  const [nameTaken, setNameTaken] = useState(false);
  const fill = height === "100%";

  const safeTab = Math.min(activeTab, Math.max(0, fileNames.length - 1));
  const currentFile = fileNames[safeTab] || "";
  const currentContent = files[currentFile] || "";
  const monacoLang = getMonacoLanguage(language);

  const isFileReadOnly = (name: string) => {
    if (readOnly) return true;
    const meta = filesMetadata?.[name];
    if (!meta) return false;
    return meta.display === "read" || meta.display === "hidden";
  };

  const canDelete = (name: string) => {
    if (readOnly) return false;
    const meta = filesMetadata?.[name];
    if (!meta) return true;
    return meta.display === "read_write";
  };

  const handleContentChange = (value: string | undefined) => {
    // Loading other content in a read-only file also counts as a change for the editor.
    if (!onChange || !currentFile || isFileReadOnly(currentFile)) return;
    onChange({ ...files, [currentFile]: value || "" });
  };

  const openNaming = (file?: string) => {
    setNaming({ file });
    setNewFileName(file ?? "");
    setNameTaken(false);
  };

  const handleName = () => {
    const typed = newFileName.trim();
    if (!typed || !onChange || !naming) return;
    // Renaming keeps the name as it was typed, for files such as "Makefile".
    const name = naming.file || typed.includes(".") ? typed : `${typed}${getFileExtension(language)}`;
    if (name !== naming.file) {
      // It would replace the one that is there. The permissions are saved in "files_metadata".
      if (name in files || name === "files_metadata") { setNameTaken(true); return; }
      if (naming.file) {
        onChange(withNames(files, { [naming.file]: name }));
        onRename?.(naming.file, name);
      } else {
        onChange({ ...files, [name]: "" });
        setActiveTab(fileNames.length);
      }
    }
    setNaming(null);
  };

  const askDeleteFile = (name: string) => {
    if (!files[name].trim()) handleDeleteFile(name);
    else setQuestion({ title: `¿Eliminar ${name}?`, text: "Se borra con todo su contenido.", action: "Eliminar", danger: true, onConfirm: () => handleDeleteFile(name) });
  };

  const handleDeleteFile = (name: string) => {
    if (!onChange) return;
    const next = { ...files };
    delete next[name];
    onChange(next);
    setActiveTab(0);
  };

  return (
    <Box sx={fill ? { height: "100%", minHeight: 0, display: "flex", flexDirection: "column" } : undefined}>
      <Box sx={{ display: "flex", alignItems: "center", borderBottom: 1, borderColor: "divider", bgcolor: "background.paper", flexShrink: 0 }}>
        <Tabs value={safeTab} onChange={(_, v) => setActiveTab(v)} variant="scrollable" scrollButtons="auto">
          {fileNames.map((name) => (
            <Tab
              key={name}
              label={
                <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                  {name}
                  {canDelete(name) && (
                    // Hidden from screen readers: it would become part of the tab's name.
                    <Box component="span" aria-hidden title={`Eliminar ${name}`} onClick={(e: React.MouseEvent) => { e.stopPropagation(); askDeleteFile(name); }} sx={{ display: "flex", ml: 0.5, "&:hover": { color: "error.main" } }}>
                      <CloseIcon sx={{ fontSize: 16 }} />
                    </Box>
                  )}
                </Box>
              }
            />
          ))}
        </Tabs>
        {!readOnly && (
          <IconButton size="small" aria-label="Agregar archivo" title="Agregar archivo" onClick={() => openNaming()} sx={{ ml: 1, color: "text.primary" }}>
            <AddIcon />
          </IconButton>
        )}
        {currentFile && canDelete(currentFile) && (
          <IconButton size="small" aria-label={`Renombrar ${currentFile}`} title="Renombrar archivo" onClick={() => openNaming(currentFile)} sx={{ color: "text.primary" }}>
            <EditIcon sx={{ fontSize: 18 }} />
          </IconButton>
        )}
      </Box>

      {naming && (
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap", p: 1, bgcolor: "background.paper", flexShrink: 0 }}>
          <TextField size="small" autoFocus sx={{ flex: "0 1 220px", minWidth: "140px" }} placeholder="Nombre del archivo" slotProps={{ htmlInput: { "aria-label": "Nombre del archivo" } }} value={newFileName} error={nameTaken} helperText={nameTaken ? "Ya hay un archivo con ese nombre" : undefined} onChange={(e) => { setNewFileName(e.target.value); setNameTaken(false); }} onKeyDown={(e) => e.key === "Enter" && handleName()} />
          <Button size="small" onClick={handleName}>{naming.file ? "Renombrar" : "Agregar"}</Button>
          <Button size="small" color="inherit" onClick={() => setNaming(null)}>Cancelar</Button>
        </Stack>
      )}

      {currentFile && (
        <Box sx={fill ? { flex: 1, minHeight: 0 } : undefined}>
          {/* One editor per file. Sharing it, changing tabs wrote one file's content in another, and undo did too. */}
          <MonacoEditor
            key={currentFile}
            value={currentContent}
            language={monacoLang}
            readOnly={isFileReadOnly(currentFile)}
            onChange={handleContentChange}
            height={height}
          />
        </Box>
      )}
      <ConfirmDialog question={question} onClose={() => setQuestion(null)} />
    </Box>
  );
}
