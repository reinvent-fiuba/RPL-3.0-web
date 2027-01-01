"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

let unsaved = false;

/** Asks before losing what is written and not saved. */
export const mayLeave = () => !unsaved || window.confirm("Hay cambios sin guardar. ¿Salir igual y perderlos?");

/** After the person accepts losing it, so that the browser doesn't ask again. */
export const discardChanges = () => { unsaved = false; };

// The back button. Browsers call these in the order they were added, and Next's changes the page, so this
// one is added when the app loads: state.tsx, which every page uses, imports this file.
if (typeof window !== "undefined") {
  let returning = false;
  window.addEventListener("popstate", (e) => {
    if (!returning && mayLeave()) return;
    e.stopImmediatePropagation();
    // The address has already changed by now. Going forward to undo that brings another popstate.
    if (!returning) window.history.forward();
    returning = !returning;
  });
}

/** `router.push` for what is on screen next to a form. */
export function useGuardedPush() {
  const router = useRouter();
  return (path: string) => { if (mayLeave()) router.push(path); };
}

/** While `dirty`, asks before closing or reloading the page, going back, or using `useGuardedPush`. */
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    unsaved = true;
    const onUnload = (e: BeforeUnloadEvent) => { if (unsaved) e.preventDefault(); };
    window.addEventListener("beforeunload", onUnload);
    return () => {
      unsaved = false;
      window.removeEventListener("beforeunload", onUnload);
    };
  }, [dirty]);
}
