import { describe, it, expect } from "vitest";
import { calendarGrid } from "@/utils/calendar";

const now = new Date(2026, 11, 29, 15);
const days = (values: { date: string; count: number }[]) => calendarGrid(values, now).weeks.flat().filter((d) => d !== null);

describe("calendarGrid", () => {
  it("shows half a year up to today when there is nothing older", () => {
    const { weeks } = calendarGrid([{ date: "2026-12-01", count: 4 }], now);
    expect(weeks).toHaveLength(26);
    const shown = days([{ date: "2026-12-01", count: 4 }]);
    expect(shown[shown.length - 1].date).toBe("2026-12-29");
    expect(shown.find((d) => d.count)?.date).toBe("2026-12-01");
  });

  it("goes back to the first submission", () => {
    const shown = days([{ date: "2026-03-10", count: 2 }, { date: "2026-12-01", count: 1 }]);
    expect(shown[0].date).toBe("2026-03-08");
    expect(shown[shown.length - 1].date).toBe("2026-12-29");
  });

  it("ends on the last submission of a past semester", () => {
    const shown = days([{ date: "2025-03-20", count: 2 }, { date: "2025-07-10", count: 3 }]);
    expect(shown[shown.length - 1]).toEqual({ date: "2025-07-10", count: 3 });
    expect(shown.some((d) => d.date === "2025-03-20" && d.count === 2)).toBe(true);
  });

  it("covers each day once, and says the year in January", () => {
    const shown = days([{ date: "2025-10-01", count: 1 }]).map((d) => d.date);
    expect(new Set(shown).size).toBe(shown.length);
    expect(calendarGrid([{ date: "2025-10-01", count: 1 }, { date: "2026-12-01", count: 1 }], now).monthLabels.map((m) => m.label)).toContain("ene 2026");
  });
});
