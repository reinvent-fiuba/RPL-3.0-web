import { request } from "@/lib/request";
import type { Activity, Category, FilesMetadata, FileDisplayMode } from "@/types";
import { FILE_DISPLAY_MODE } from "@/types";
import { getMainFile } from "@/utils/constants";

const BASE = process.env.NEXT_PUBLIC_ACTIVITIES_API_BASE_URL || "http://localhost:8001/api/v3";

type ActivityCreateData = {
  name: string;
  description?: string;
  language: string;
  points: number;
  category_id: number;
  compilation_flags?: string;
  active?: boolean;
};

type ActivityUpdateData = Partial<ActivityCreateData> & { is_io_tested?: boolean; activity_unit_tests_content?: string };

function toBaseLanguage(lang: string): string {
  return lang.split("_")[0];
}

function buildActivityFormData(data: ActivityCreateData | ActivityUpdateData, files?: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, val] of Object.entries(data)) {
    if (val === undefined || val === null) continue;
    fd.append(key, key === "language" ? toBaseLanguage(String(val)) : String(val));
  }
  if (files) {
    for (const [filename, content] of Object.entries(files)) {
      fd.append("starting_files", new File([content], filename, { type: "text/plain" }));
    }
  }
  return fd;
}

export const create = (courseId: number, data: ActivityCreateData, files: Record<string, string>): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities`, formData: buildActivityFormData(data, files), method: "POST" });

export const edit = (courseId: number, activityId: number, data: ActivityUpdateData, files?: Record<string, string>): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}`, formData: buildActivityFormData(data, files), method: "PATCH" });

export const get = (courseId: number, activityId: number): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}`, method: "GET" });

export const getAll = (courseId: number): Promise<Activity[]> =>
  request({ url: `${BASE}/courses/${courseId}/activities`, method: "GET" });

export const deleteActivity = (courseId: number, activityId: number) =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}`, method: "DELETE" });

export const getCategories = (courseId: number): Promise<Category[]> =>
  request({ url: `${BASE}/courses/${courseId}/activityCategories`, method: "GET" });

export const createCategory = (courseId: number, data: { name: string; description?: string }): Promise<Category> =>
  request({ url: `${BASE}/courses/${courseId}/activityCategories`, body: JSON.stringify(data), method: "POST" });

export const editCategory = (courseId: number, categoryId: number, data: { name: string; description?: string; active?: boolean }): Promise<Category> =>
  request({ url: `${BASE}/courses/${courseId}/activityCategories/${categoryId}`, body: JSON.stringify(data), method: "PATCH" });

export const getStartingFiles = (courseId: number, rplFileId: number): Promise<Record<string, string>> =>
  request({ url: `${BASE}/courses/${courseId}/extractedRPLFile/${rplFileId}`, method: "GET" });

export function parseStartingFiles(raw: Record<string, string>): { files: Record<string, string>; filesMetadata: FilesMetadata } {
  const { files_metadata: rawMeta, ...files } = raw;
  const parsed: Record<string, { display: string }> = rawMeta ? JSON.parse(rawMeta) : {};
  const filesMetadata: FilesMetadata = {};
  for (const name of Object.keys(files)) {
    filesMetadata[name] = { display: (parsed[name]?.display as FileDisplayMode) ?? FILE_DISPLAY_MODE.READ_WRITE };
  }
  return { files, filesMetadata };
}

/**
 * The files a student starts from. Python programs run from assignment_main.py, so when an activity
 * graded by input and output lacks it, the student gets an empty one they can't delete.
 */
export function parseStudentFiles(activity: Activity, raw: Record<string, string>) {
  const { files, filesMetadata } = parseStartingFiles(raw);
  const main = getMainFile("python");
  // The metadata also names the files hidden from the student.
  const hidden = !(main in files) && !!raw.files_metadata && main in JSON.parse(raw.files_metadata);
  if (!activity.language.startsWith("python") || !activity.is_io_tested || main in files || hidden) {
    return { files, filesMetadata };
  }
  return {
    files: { [main]: "# tu código", ...files },
    filesMetadata: { ...filesMetadata, [main]: { display: FILE_DISPLAY_MODE.WRITE_CANT_DELETE } },
  };
}

export const getStartingFilesForStudent = (courseId: number, rplFileId: number): Promise<Record<string, string>> =>
  request({ url: `${BASE}/courses/${courseId}/extractedRPLFileForStudent/${rplFileId}`, method: "GET" });

export const saveFilePermissions = (
  courseId: number,
  activityId: number,
  files: Record<string, string>,
  metadata: Record<string, { display: string }>,
): Promise<Activity> => {
  const filesWithMeta = { ...files, files_metadata: JSON.stringify(metadata) };
  return edit(courseId, activityId, {}, filesWithMeta);
};
