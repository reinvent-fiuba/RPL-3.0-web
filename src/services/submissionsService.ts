import { request } from "@/lib/request";
import { currentToken } from "@/lib/session";
import { parseStartingFiles } from "@/services/activitiesService";
import { newestFirst } from "@/utils/submissions";
import type { SubmissionResult } from "@/types";

const BASE = process.env.NEXT_PUBLIC_ACTIVITIES_API_BASE_URL || "http://localhost:8001/api/v3";

// The Next server cuts a longer request at 10 MB, and the API waits for the rest until it times out.
const MAX_SUBMISSION_BYTES = 9_500_000;

export const submit = async (courseId: number, activityId: number, files: Record<string, string>) => {
  if (new Blob(Object.values(files)).size > MAX_SUBMISSION_BYTES) {
    throw { status: 413, err: { detail: "La solución es demasiado grande: sus archivos no pueden pasar los 9,5 MB." } };
  }
  const fd = new FormData();
  for (const [filename, content] of Object.entries(files)) {
    fd.append("submission_files", new File([content], filename, { type: "text/plain" }));
  }
  return request({
    url: `${BASE}/courses/${courseId}/activities/${activityId}/submissions`,
    formData: fd,
    method: "POST",
  });
};

/** The student's submissions, newest first. */
export const getAll = (courseId: number, activityId: number): Promise<SubmissionResult[]> =>
  request<SubmissionResult[]>({ url: `${BASE}/courses/${courseId}/activities/${activityId}/submissions`, method: "GET" })
    .then(newestFirst);

/** A student's submissions, for their teachers, newest first. */
export const getAllFromStudent = (courseId: number, activityId: number, studentId: number): Promise<SubmissionResult[]> =>
  request<SubmissionResult[]>({
    url: `${BASE}/courses/${courseId}/activities/${activityId}/students/${studentId}/submissions`, method: "GET",
  }).then(newestFirst);

/** The files sent in a submission, by name. */
export const getSubmittedCode = (courseId: number, rplFileId: number): Promise<Record<string, string>> =>
  request({ url: `${BASE}/courses/${courseId}/extractedRPLFileForStudent/${rplFileId}`, method: "GET" })
    .then((raw) => parseStartingFiles(raw).files);

export const get = (courseId: number, activityId: number, submissionId: number): Promise<SubmissionResult> =>
  request({ url: `${BASE}/courses/${courseId}/submissions/${submissionId}/result`, method: "GET" });

export const reprocessAll = () =>
  request({ url: `${BASE}/submissions/reprocessAll`, method: "POST" });

type StreamEnd = "result" | "refused" | "closed" | "failed";

const SLOW_AFTER_MS = 90_000;
// The API sends something at least every 15 seconds.
const SILENCE_LIMIT_MS = 45_000;
const FIRST_RETRY_MS = 1_000;
const LAST_RETRY_MS = 15_000;

async function readStatusStream(
  url: string,
  signal: AbortSignal,
  onStatus: (status: string) => void,
  onResult: (result: SubmissionResult) => void,
): Promise<StreamEnd> {
  const attempt = new AbortController();
  const stop = () => attempt.abort();
  signal.addEventListener("abort", stop);
  let silence = setTimeout(stop, SILENCE_LIMIT_MS);
  try {
    const token = currentToken();
    const res = await fetch(url, {
      headers: token ? { Authorization: `${token.tokenType} ${token.accessToken}` } : {},
      signal: attempt.signal,
    });
    if ([401, 403, 404].includes(res.status)) return "refused";
    if (!res.ok || !res.body) return "failed";

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) return "closed";
      clearTimeout(silence);
      silence = setTimeout(stop, SILENCE_LIMIT_MS);
      buffer += decoder.decode(value, { stream: true });

      let boundary = buffer.indexOf("\n\n");
      while (boundary !== -1) {
        const block = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        boundary = buffer.indexOf("\n\n");
        let eventType = "message";
        let data = "";
        for (const line of block.split("\n")) {
          if (line.startsWith("event: ")) eventType = line.slice(7).trim();
          else if (line.startsWith("data: ")) data = line.slice(6).trim();
        }
        if (eventType === "error") return "refused";
        if (!data || (eventType !== "status" && eventType !== "result")) continue;
        let parsed;
        try { parsed = JSON.parse(data); } catch { continue; }
        if (signal.aborted) return "closed";
        if (eventType === "result") { onResult(parsed as SubmissionResult); return "result"; }
        onStatus(parsed.status);
      }
    }
  } catch {
    return "failed";
  } finally {
    clearTimeout(silence);
    signal.removeEventListener("abort", stop);
    attempt.abort();
  }
}

/**
 * Follows a submission until its result arrives. The connection can close before that (the load
 * balancer cuts it, the API restarts, the wifi drops), so it connects again until there is a result.
 */
export function watchStatus(
  courseId: number,
  submissionId: number,
  { onStatus, onResult, onSlow, onLost }: {
    onStatus: (status: string) => void;
    onResult: (result: SubmissionResult) => void;
    /** It is taking longer than usual. It keeps waiting. */
    onSlow: () => void;
    /** The API doesn't let this user follow it, so the result won't arrive. */
    onLost: () => void;
  },
): AbortController {
  const controller = new AbortController();
  const { signal } = controller;
  const url = `${BASE}/courses/${courseId}/submissions/${submissionId}/stream`;
  const slow = setTimeout(onSlow, SLOW_AFTER_MS);
  signal.addEventListener("abort", () => clearTimeout(slow));

  (async () => {
    let retryMs = FIRST_RETRY_MS;
    while (!signal.aborted) {
      const end = await readStatusStream(url, signal, onStatus, onResult);
      if (signal.aborted) return;
      if (end === "result" || end === "refused") {
        clearTimeout(slow);
        if (end === "refused") onLost();
        return;
      }
      retryMs = end === "closed" ? FIRST_RETRY_MS : Math.min(retryMs * 2, LAST_RETRY_MS);
      // A random extra: when the API restarts, everybody who waits is disconnected at the same moment.
      await new Promise((resolve) => setTimeout(resolve, retryMs * (1 + Math.random())));
    }
  })();

  return controller;
}

/** The definitive solutions of an activity, without their authors. Refused (403) for a student who has
 * not marked their own. */
export type DefinitiveSolution = { files: Record<string, string>; mine: boolean };

/** The user's own come first. */
export const getFinalSolutions = async (courseId: number, activityId: number): Promise<DefinitiveSolution[]> => {
  const { submission_rplfile_ids: ids, own_submission_rplfile_ids: ownIds = [] } = await request<{
    submission_rplfile_ids: number[]; own_submission_rplfile_ids?: number[];
  }>({
    url: `${BASE}/courses/${courseId}/activities/${activityId}/allFinalSubmissions`, method: "GET",
  });
  if (ids.length === 0) return [];
  const raw = await request<Record<string, string>[]>({
    url: `${BASE}/courses/${courseId}/extractedRPLFilesForStudent/${ids.join(",")}`, method: "GET",
  });
  return raw.map((files, i) => ({ files: parseStartingFiles(files).files, mine: ownIds.includes(ids[i]) }))
    .sort((a, b) => Number(b.mine) - Number(a.mine));
};

export const markAsFinal = (courseId: number, activityId: number, submissionId: number) =>
  request({
    url: `${BASE}/courses/${courseId}/activities/${activityId}/submissions/${submissionId}/final`,
    method: "PUT",
  });
