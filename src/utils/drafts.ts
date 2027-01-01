/** Code that a student hasn't sent, kept in this browser so a reload, Back or an expired session don't lose it. */

const PREFIX = "rpl_draft:";
const KEEP_DAYS = 60;

type Draft = { files: Record<string, string>; savedAt: number };

// The user is part of the key: in the faculty's labs several people use the same browser.
const keyOf = (userId: number, activityId: number) => `${PREFIX}${userId}:${activityId}`;

function parse(raw: string | null): Draft | null {
  try {
    const draft = JSON.parse(raw ?? "null") as Draft | null;
    return draft && typeof draft.files === "object" && draft.files !== null ? draft : null;
  } catch {
    return null;
  }
}

/** False if the browser didn't keep it (no space left, or storage turned off). */
export function saveDraft(userId: number, activityId: number, files: Record<string, string>): boolean {
  try {
    localStorage.setItem(keyOf(userId, activityId), JSON.stringify({ files, savedAt: Date.now() } satisfies Draft));
    return true;
  } catch {
    return false;
  }
}

export function removeDraft(userId: number, activityId: number): void {
  try {
    localStorage.removeItem(keyOf(userId, activityId));
  } catch {
    // Storage is turned off, so there is none.
  }
}

/** The files of the draft, if there is one. Also deletes the ones that nobody came back for. */
export function readDraft(userId: number, activityId: number): Record<string, string> | null {
  try {
    const oldest = Date.now() - KEEP_DAYS * 24 * 60 * 60 * 1000;
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith(PREFIX) && !((parse(localStorage.getItem(key))?.savedAt ?? 0) > oldest)) localStorage.removeItem(key);
    }
    return parse(localStorage.getItem(keyOf(userId, activityId)))?.files ?? null;
  } catch {
    return null;
  }
}
