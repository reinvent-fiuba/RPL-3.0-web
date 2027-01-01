"use client";

import React, { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from "@mui/material";

export type Question = { title: string; text: string; action: string; danger?: boolean; onConfirm: () => void };

export default function ConfirmDialog({ question, onClose }: { question: Question | null; onClose: () => void }) {
  // Kept while the dialog closes, which takes a moment.
  const [shown, setShown] = useState(question);
  if (question && question !== shown) setShown(question);
  return (
    <Dialog open={!!question} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="confirm-title">
      <DialogTitle id="confirm-title">{shown?.title}</DialogTitle>
      <DialogContent><DialogContentText>{shown?.text}</DialogContentText></DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancelar</Button>
        <Button color={shown?.danger ? "error" : "primary"} onClick={() => { question?.onConfirm(); onClose(); }}>{shown?.action}</Button>
      </DialogActions>
    </Dialog>
  );
}
