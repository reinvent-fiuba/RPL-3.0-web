import { request } from "@/lib/request";

export type SubmissionStats = {
  total_submissions: number;
  successful_submissions: number;
  submissions_with_build_errors: number;
  submissions_with_failures: number;
  submissions_with_runtime_errors: number;
  avg_submissions_by_student?: number | null;
  total_submitters?: number;
  total_submitters_with_at_least_one_successful_submission?: number;
};
type ActivityMeta = { id: number; name: string; points: number; category_name: string };
type StudentMeta = { id: number; name: string; surname: string; username: string; student_id?: string };
export type ActivityStats = SubmissionStats & ActivityMeta;
export type StudentStats = SubmissionStats & StudentMeta;

const ACTIVITIES_BASE = process.env.NEXT_PUBLIC_ACTIVITIES_API_BASE_URL || "http://localhost:8001/api/v3";

export const getMyActivitiesStats = (courseId: number) =>
  request({ url: `${ACTIVITIES_BASE}/stats/courses/${courseId}/activities/me`, method: "GET" });

export const getMySubmissionsStats = (courseId: number) =>
  request({ url: `${ACTIVITIES_BASE}/stats/courses/${courseId}/submissions/me`, method: "GET" });

/** Counts the students' submissions to the course's active activities. `metadata[i]` says what
 * `submissions_stats[i]` is about. Rows with no submissions are included, except by date. */
type StatsFilters = { date?: string; categoryId?: number; activityId?: number; studentId?: number };

function getSubmissionStats<M>(courseId: number, groupBy: "user" | "activity" | "date", filters: StatsFilters = {}) {
  const params = new URLSearchParams({ group_by: groupBy });
  if (filters.date) params.set("date", filters.date);
  if (filters.categoryId) params.set("category_id", String(filters.categoryId));
  if (filters.activityId) params.set("activity_id", String(filters.activityId));
  if (filters.studentId) params.set("user_id", String(filters.studentId));
  return request<{ submissions_stats: SubmissionStats[]; metadata: M[] }>({
    url: `${ACTIVITIES_BASE}/stats/courses/${courseId}/submissions?${params}`, method: "GET",
  }).then(({ submissions_stats, metadata }) => submissions_stats.map((stats, i) => ({ ...stats, ...metadata[i] })));
}

export const getSubmissionStatsByDate = (courseId: number) => getSubmissionStats<{ date: string }>(courseId, "date");

export const getSubmissionStatsByStudent = (courseId: number, filters?: StatsFilters): Promise<StudentStats[]> =>
  getSubmissionStats<StudentMeta>(courseId, "user", filters);

export const getSubmissionStatsByActivity = (courseId: number, filters?: StatsFilters): Promise<ActivityStats[]> =>
  getSubmissionStats<ActivityMeta>(courseId, "activity", filters);
