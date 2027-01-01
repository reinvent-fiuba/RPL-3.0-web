export type DayCount = { date: string; count: number };
type Calendar = { weeks: (DayCount | null)[][]; monthLabels: { label: string; col: number }[] };

const MIN_WEEKS = 26;
const isoDate = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
const localDay = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d); };
const daysBefore = (d: Date, days: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() - days);
const weekStart = (d: Date) => daysBefore(d, d.getDay());

/** Whole weeks, from Sunday, that cover every day with submissions, and at least half a year. It ends today,
 * or on the last submission if that was more than half a year ago: then the course is from a past semester. */
export function calendarGrid(values: DayCount[], now = new Date()): Calendar {
  const today = daysBefore(now, 0);
  const countOf = new Map(values.map((v) => [v.date, v.count]));
  const dates = values.filter((v) => v.count > 0).map((v) => v.date).sort();
  const last = dates.length ? localDay(dates[dates.length - 1]) : today;
  const recentStart = daysBefore(weekStart(today), (MIN_WEEKS - 1) * 7);
  const end = last < recentStart || last > today ? last : today;
  const minStart = daysBefore(weekStart(end), (MIN_WEEKS - 1) * 7);
  const firstWeek = dates.length ? weekStart(localDay(dates[0])) : minStart;

  const weeks: Calendar["weeks"] = [];
  const monthLabels: Calendar["monthLabels"] = [];
  let month = "";
  let day = firstWeek < minStart ? firstWeek : minStart;
  while (day <= end) {
    const week: (DayCount | null)[] = [];
    for (let i = 0; i < 7; i++) {
      const date = isoDate(day);
      week.push(day <= end ? { date, count: countOf.get(date) ?? 0 } : null);
      if (day <= end && date.slice(0, 7) !== month) {
        month = date.slice(0, 7);
        const name = day.toLocaleString("es", { month: "short" });
        monthLabels.push({ label: day.getMonth() === 0 ? `${name} ${day.getFullYear()}` : name, col: weeks.length });
      }
      day = daysBefore(day, -1);
    }
    weeks.push(week);
  }
  return { weeks, monthLabels };
}
