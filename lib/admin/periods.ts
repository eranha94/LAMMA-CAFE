// Date ranges for the dashboard, computed in Israel time.

export type PeriodId = "today" | "week" | "month" | "last-month" | "30d" | "quarter" | "year" | "custom";

export const PERIODS: { id: Exclude<PeriodId, "custom">; label: string }[] = [
  { id: "today", label: "היום" },
  { id: "week", label: "השבוע" },
  { id: "month", label: "החודש" },
  { id: "last-month", label: "חודש קודם" },
  { id: "30d", label: "30 יום" },
  { id: "quarter", label: "רבעון" },
  { id: "year", label: "השנה" },
];

const iso = (d: Date) => d.toISOString().slice(0, 10);
const isIso = (value: string | undefined): value is string => !!value && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(Date.parse(value));

export function todayInIsrael(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jerusalem" }).format(new Date());
}

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return iso(d);
};

export type Range = { period: PeriodId; from: string; to: string; label: string };

export function resolveRange(period?: string, from?: string, to?: string): Range {
  const today = todayInIsrael();
  const [y, m] = today.split("-").map(Number);
  const startOfMonth = (year: number, month: number) => iso(new Date(Date.UTC(year, month - 1, 1)));
  const endOfMonth = (year: number, month: number) => iso(new Date(Date.UTC(year, month, 0)));

  if (period === "custom" && isIso(from) && isIso(to)) {
    const [a, b] = from <= to ? [from, to] : [to, from];
    return { period: "custom", from: a, to: b, label: `${fmt(a)} – ${fmt(b)}` };
  }
  switch (period) {
    case "today":
      return { period, from: today, to: today, label: "היום" };
    case "week": {
      const dow = new Date(`${today}T00:00:00Z`).getUTCDay(); // 0 = Sunday, Israeli week starts Sunday
      return { period, from: addDays(today, -dow), to: today, label: "השבוע" };
    }
    case "last-month": {
      const lm = m === 1 ? 12 : m - 1;
      const ly = m === 1 ? y - 1 : y;
      return { period, from: startOfMonth(ly, lm), to: endOfMonth(ly, lm), label: "חודש קודם" };
    }
    case "30d":
      return { period, from: addDays(today, -29), to: today, label: "30 הימים האחרונים" };
    case "quarter": {
      const qStart = Math.floor((m - 1) / 3) * 3 + 1;
      return { period, from: startOfMonth(y, qStart), to: today, label: "הרבעון" };
    }
    case "year":
      return { period, from: `${y}-01-01`, to: today, label: `${y}` };
    default:
      return { period: "month", from: startOfMonth(y, m), to: today, label: "החודש" };
  }
}

/** The same-length window right before the given range, for comparison. */
export function previousRange(range: Range): { from: string; to: string } {
  const length = Math.round((Date.parse(range.to) - Date.parse(range.from)) / 86400000);
  if (range.period === "month" || range.period === "last-month") {
    const [y, m, d] = range.from.split("-").map(Number);
    const pm = m === 1 ? 12 : m - 1;
    const py = m === 1 ? y - 1 : y;
    const start = iso(new Date(Date.UTC(py, pm - 1, d)));
    const end = iso(new Date(Date.UTC(py, pm - 1, d + length)));
    const lastDay = iso(new Date(Date.UTC(py, pm, 0)));
    return { from: start, to: end > lastDay ? lastDay : end };
  }
  return { from: addDays(range.from, -(length + 1)), to: addDays(range.from, -1) };
}

export const fmt = (date: string) => {
  const [y, m, d] = date.split("-");
  return `${Number(d)}.${Number(m)}.${y.slice(2)}`;
};

export { isIso };
