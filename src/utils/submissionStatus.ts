type StatusInfo = {
  label: string;
  /** Icon in lists. */
  icon: string;
  /** Names of theme tokens. */
  bg: "greenBg" | "redBg" | "amberBg" | "blueBg" | "surface2";
  color: "green" | "red" | "amber" | "blue" | "textMuted";
  /** The result is still to come. */
  waiting?: boolean;
};

/** Every status the API can send for a submission (SubmissionStatus in the API's shared/enums.py). */
export const SUBMISSION_STATUS: Record<string, StatusInfo> = {
  SUCCESS: { label: "Resuelto", icon: "✓", bg: "greenBg", color: "green" },
  FAILURE: { label: "Fallado", icon: "✗", bg: "redBg", color: "red" },
  BUILD_ERROR: { label: "Error de compilación", icon: "!", bg: "redBg", color: "red" },
  RUNTIME_ERROR: { label: "Error de ejecución", icon: "!", bg: "redBg", color: "red" },
  TIME_OUT: { label: "Tiempo agotado", icon: "⏱", bg: "amberBg", color: "amber" },
  ENQUEUED: { label: "En cola…", icon: "…", bg: "blueBg", color: "blue", waiting: true },
  PENDING: { label: "En proceso…", icon: "…", bg: "blueBg", color: "blue", waiting: true },
  PROCESSING: { label: "Ejecutando…", icon: "…", bg: "blueBg", color: "blue", waiting: true },
};

/** The API sends an empty status for an activity without submissions. A status this version does not
 * know is shown as it comes, never as "not submitted". */
export function submissionStatus(status: string | null | undefined): StatusInfo {
  if (!status) return { label: "Sin entregar", icon: "?", bg: "surface2", color: "textMuted" };
  return SUBMISSION_STATUS[status] ?? { label: status, icon: "?", bg: "surface2", color: "textMuted" };
}

/** How far the student got with an activity, from their best submission. */
export function activityProgress(status: string | null | undefined): "Sin comenzar" | "Intentado" | "Resuelto" {
  if (!status) return "Sin comenzar";
  return status === "SUCCESS" ? "Resuelto" : "Intentado";
}
