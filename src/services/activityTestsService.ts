import { request } from "@/lib/request";
import type { Activity } from "@/types";

const BASE = process.env.NEXT_PUBLIC_ACTIVITIES_API_BASE_URL || "http://localhost:8001/api/v3";

export const createIOTest = (courseId: number, activityId: number, data: { name: string; test_in: string; test_out: string }) =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/iotests`, body: JSON.stringify(data), method: "POST" });

export const editIOTest = (courseId: number, activityId: number, testId: number, data: { name: string; test_in: string; test_out: string }) =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/iotests/${testId}`, body: JSON.stringify(data), method: "PUT" });

export const deleteIOTest = (courseId: number, activityId: number, testId: number) =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/iotests/${testId}`, method: "DELETE" });

export const createUnitTests = (courseId: number, activityId: number, code: string): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/unittests`, body: JSON.stringify({ unit_tests_code: code }), method: "POST" });

export const deleteUnitTests = (courseId: number, activityId: number): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/unittests`, method: "DELETE" });

export const updateUnitTests = (courseId: number, activityId: number, code: string): Promise<Activity> =>
  request({ url: `${BASE}/courses/${courseId}/activities/${activityId}/unittests`, body: JSON.stringify({ unit_tests_code: code }), method: "PUT" });
