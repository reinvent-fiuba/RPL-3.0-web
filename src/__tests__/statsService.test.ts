import { describe, it, expect, vi } from "vitest";
import * as statsService from "@/services/statsService";
import { request } from "@/lib/request";

vi.mock("@/lib/request", () => ({ request: vi.fn() }));

describe("getSubmissionStatsByStudent", () => {
  it("sends only the filters in use and joins each row with who it is about", async () => {
    vi.mocked(request).mockResolvedValue({
      submissions_stats: [{ total_submissions: 3 }, { total_submissions: 0 }],
      metadata: [{ id: 5, name: "Ana" }, { id: 6, name: "Beto" }],
    });
    const rows = await statsService.getSubmissionStatsByStudent(1, { date: "2026-10-02", activityId: 9 });
    expect(rows).toEqual([{ total_submissions: 3, id: 5, name: "Ana" }, { total_submissions: 0, id: 6, name: "Beto" }]);
    const url = new URL(vi.mocked(request).mock.calls[0][0].url);
    expect(url.pathname).toMatch(/\/stats\/courses\/1\/submissions$/);
    expect(Object.fromEntries(url.searchParams)).toEqual({ group_by: "user", date: "2026-10-02", activity_id: "9" });
  });
});
