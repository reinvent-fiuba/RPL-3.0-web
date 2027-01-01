import { request } from "@/lib/request";
import type { Student } from "@/types";

const BASE = process.env.NEXT_PUBLIC_USERS_API_BASE_URL || "http://localhost:8000/api/v3";

/** The API never returns more users than this, so a longer list has to be searched. */
export const MAX_USERS_FOUND = 30;

/** Finds users by username or full name. Admins only. */
export const find = (query = ""): Promise<Student[]> =>
  request({ url: `${BASE}/users?${new URLSearchParams({ query: query.trim() })}`, method: "GET" });
