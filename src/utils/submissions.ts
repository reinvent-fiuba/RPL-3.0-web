import { FILE_DISPLAY_MODE } from "@/types";
import type { FilesMetadata, SubmissionResult } from "@/types";
import { submissionStatus } from "@/utils/submissionStatus";

// The API returns them in no set order (in practice, oldest first).
export function newestFirst(submissions: SubmissionResult[]): SubmissionResult[] {
  return [...submissions].sort(
    (a, b) => Date.parse(b.submission_date) - Date.parse(a.submission_date) || b.id - a.id,
  );
}

/** The list with this submission in it, in place of an older version of it. */
export function withSubmission(submissions: SubmissionResult[], submission: SubmissionResult): SubmissionResult[] {
  return newestFirst([submission, ...submissions.filter((s) => s.id !== submission.id)]);
}

export function sameFiles(a: Record<string, string>, b: Record<string, string>): boolean {
  const names = Object.keys(a);
  return names.length === Object.keys(b).length && names.every((name) => a[name] === b[name]);
}

const GRADED_OR_LOST_AFTER_MS = 60 * 60 * 1000;

/** Whether the result can still arrive. The API gives up on a submission after an hour, and the
 * database has old ones that never got a result. */
export function isStillWaiting(submission: SubmissionResult, now = Date.now()): boolean {
  // The API sends this date in UTC, without saying so.
  const sentAt = Date.parse(`${submission.submission_date}-03:00`);
  return !!submissionStatus(submission.submission_status).waiting && now - sentAt < GRADED_OR_LOST_AFTER_MS;
}

/**
 * The editor's files after loading a past submission. Files the student cannot edit keep the
 * activity's current version, and files they cannot delete are never missing.
 */
export function filesFromSubmission(
  submitted: Record<string, string>,
  current: Record<string, string>,
  metadata: FilesMetadata,
): Record<string, string> {
  const files = { ...submitted };
  for (const [name, content] of Object.entries(current)) {
    const display = metadata[name]?.display;
    const cannotEdit = display === FILE_DISPLAY_MODE.READ || display === FILE_DISPLAY_MODE.HIDDEN;
    const cannotDelete = display === FILE_DISPLAY_MODE.WRITE_CANT_DELETE;
    if (cannotEdit || (cannotDelete && !(name in files))) files[name] = content;
  }
  return files;
}
