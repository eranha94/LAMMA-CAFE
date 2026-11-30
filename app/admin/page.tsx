import Link from "next/link";
import { requireManager } from "@/lib/admin/users";
import { computeSeries, computeTotals, dayDiff, expensesByCategory, getVatRate, listEntries, netOf, revenueByMethod, type Totals } from "@/lib/admin/finance";
import { categoryById, EXPENSE_CATEGORIES, shekel } from "@/lib/admin/finance-config";
import { fmt, PERIODS, previousRange, resolveRange, todayInIsrael } from "@/lib/admin/periods";
import { AdminHeader } from "./admin-header";
import { BarsChart, EntryForms, EntriesTable, VatForm } from "./dashboard-parts";

export const metadata = { title: "דשבורד" };

type Search = Promise<{ period?: string; from?: string; to?: string; vat?: string }>;

const pct = (value: number | null) => (value === null ? "—" : `${(value * 100).toFixed(1)}%`);

function delta(current: number, previous: number) {
  if (!previous) return null;
  return (current - previous) / Math.abs(previous);
}

export default async function DashboardPage({ searchParams }: { searchParams: Search }) {
  const user = await requireManager();
  const params = await searchParams;
  const range = resolveRange(params.period, params.from, params.to);
  const excludeVat = params.vat !== "gross";
  const prev = previousRange(range);

  const [vatRate, list, prevList] = await Promise.all([
    getVatRate(),
    listEntries(range.from, range.to),
    listEntries(prev.from, prev.to),
  ]);

  const days = dayDiff(range.from, range.to) + 1;
  const totals = computeTotals(list, vatRate, excludeVat, days);
  const before = computeTotals(prevList, vatRate, excludeVat, dayDiff(prev.from, prev.to) + 1);
  const series = computeSeries(list, range.from, range.to, vatRate, excludeVat);
  const byCategory = expensesByCategory(list, vatRate, excludeVat);
  const byMethod = revenueByMethod(list, vatRate, excludeVat);

  const query = (extra: Record<string, string>) => {
    const q = new URLSearchParams({ period: range.period, ...(range.period === "custom" ? { from: range.from, to: range.to } : {}), ...(excludeVat ? {} : { vat: "gross" }), ...extra });
    return `/admin?${q.toString()}`;
  };

  const tiles: { key: keyof Totals; label: string; note?: string; good: "up" | "down"; margin?: number | null; strong?: boolean }[] = [
    { key: "revenue", label: "הכנסות", good: "up", strong: true },
    { key: "cogs", label: "עלות מכר", note: "חומרי גלם, משקאות, אריזות", good: "down" },
    { key: "grossProfit", label: "רווח גולמי", good: "up", margin: totals.grossMargin, strong: true },
    { key: "opex", label: "הוצאות תפעול", note: "שכר, שכירות, חשבונות ועוד", good: "down" },
    { key: "operatingProfit", label: "רווח תפעולי", good: "up", margin: totals.operatingMargin, strong: true },
    { key: "avgDailyRevenue", label: "ממוצע הכנסה ליום", note: `${totals.activeDays} ימי פעילות`, good: "up" },
  ];

  const pnlLines = (cogs: boolean) =>
    EXPENSE_CATEGORIES.filter((c) => c.cogs === cogs).map((c) => ({
      ...c,
      value: list.filter((e) => e.type === "expense" && e.category === c.id).reduce((s, e) => s + netOf(e, vatRate, excludeVat), 0),
    }));

  return (
    <>
      <AdminHeader user={user} active="dashboard" />
      <main className="ad-main">
        <section className="ad-toolbar" aria-label="סינון">
          <div>
            <h1>דוח כספי · {range.label}</h1>
            <p className="ad-muted">
              {fmt(range.from)} – {fmt(range.to)} · {excludeVat ? `לפני מע״מ (${vatRate}%)` : "כולל מע״מ"} · השוואה ל־{fmt(prev.from)}–{fmt(prev.to)}
            </p>
          </div>
          <nav className="ad-chips" aria-label="תקופה">
            {PERIODS.map((p) => (
              <Link key={p.id} href={query({ period: p.id })} className={range.period === p.id ? "is-on" : ""} scroll={false}>
                {p.label}
              </Link>
            ))}
          </nav>
          <form className="ad-range" action="/admin">
            <input type="hidden" name="period" value="custom" />
            {!excludeVat && <input type="hidden" name="vat" value="gross" />}
            <label><span>מ־</span><input type="date" name="from" defaultValue={range.from} max={todayInIsrael()} /></label>
            <label><span>עד</span><input type="date" name="to" defaultValue={range.to} /></label>
            <button className="ad-btn ad-btn-ghost" type="submit">הצגה</button>
          </form>
          <div className="ad-toggle" role="group" aria-label="מע״מ">
            <Link href={query({ vat: "net" })} className={excludeVat ? "is-on" : ""} scroll={false}>לפני מע״מ</Link>
            <Link href={query({ vat: "gross" })} className={!excludeVat ? "is-on" : ""} scroll={false}>כולל מע״מ</Link>
          </div>
          <a className="ad-btn ad-btn-ghost" href={`/admin/export?from=${range.from}&to=${range.to}`}>ייצוא לאקסל (CSV)</a>
        </section>

        <section className="ad-kpis" aria-label="מדדים">
          {tiles.map((tile) => {
            const value = totals[tile.key] as number;
            const change = delta(value, before[tile.key] as number);
            const positive = change !== null && (tile.good === "up" ? change >= 0 : change <= 0);
            return (
              <article key={tile.key} className={`ad-kpi ${tile.strong ? "is-strong" : ""} ${value < 0 ? "is-negative" : ""}`}>
                <h2>{tile.label}</h2>
                <p className="ad-kpi-value">{shekel(value)}</p>
                <p className="ad-kpi-meta">
                  {tile.margin !== undefined && <span className="ad-margin">{pct(tile.margin)} מההכנסות</span>}
                  {change !== null ? (
                    <span className={positive ? "is-good" : "is-bad"}>
                      {change >= 0 ? "▲" : "▼"} {Math.abs(change * 100).toFixed(0)}% מול תקופה קודמת
                    </span>
                  ) : (
                    <span className="ad-muted">אין נתונים להשוואה</span>
                  )}
                </p>
                {tile.note && <p className="ad-kpi-note">{tile.note}</p>}
              </article>
            );
          })}
        </section>

        {list.length === 0 && (
          <p className="ad-empty">אין עדיין נתונים בתקופה הזו. מזינים הכנסות והוצאות בטופס למטה, והדשבורד יתמלא.</p>
        )}

        <section className="ad-grid">
          <article className="ad-card ad-span-2">
            <header className="ad-card-head">
              <h2>הכנסות מול הוצאות</h2>
              <p className="ad-muted">{dayDiff(range.from, range.to) > 62 ? "לפי חודש" : "לפי יום"}</p>
            </header>
            <BarsChart data={series} />
          </article>

          <article className="ad-card">
            <header className="ad-card-head"><h2>דוח רווח והפסד</h2><p className="ad-muted">{excludeVat ? "לפני מע״מ" : "כולל מע״מ"}</p></header>
            <table className="ad-pnl">
              <tbody>
                <tr className="is-total"><th>הכנסות</th><td>{shekel(totals.revenue)}</td></tr>
                <tr className="is-group"><th colSpan={2}>עלות מכר</th></tr>
                {pnlLines(true).map((line) => (
                  <tr key={line.id}><th>{line.label}</th><td>({shekel(line.value)})</td></tr>
                ))}
                <tr className="is-total"><th>רווח גולמי <small>{pct(totals.grossMargin)}</small></th><td className={totals.grossProfit < 0 ? "is-neg" : ""}>{shekel(totals.grossProfit)}</td></tr>
                <tr className="is-group"><th colSpan={2}>הוצאות תפעול</th></tr>
                {pnlLines(false).filter((line) => line.value > 0).map((line) => (
                  <tr key={line.id}><th>{line.label}</th><td>({shekel(line.value)})</td></tr>
                ))}
                {pnlLines(false).every((line) => line.value === 0) && <tr><th className="ad-muted">אין הוצאות תפעול בתקופה</th><td /></tr>}
                <tr className="is-total is-final"><th>רווח תפעולי <small>{pct(totals.operatingMargin)}</small></th><td className={totals.operatingProfit < 0 ? "is-neg" : ""}>{shekel(totals.operatingProfit)}</td></tr>
              </tbody>
            </table>
          </article>

          <article className="ad-card">
            <header className="ad-card-head"><h2>הוצאות לפי קטגוריה</h2></header>
            <SliceBars slices={byCategory} total={totals.expenses} color="var(--viz-expense)" empty="אין הוצאות בתקופה" tag={(id) => (categoryById(id)?.cogs ? "עלות מכר" : undefined)} />
          </article>

          <article className="ad-card">
            <header className="ad-card-head"><h2>הכנסות לפי אמצעי תשלום</h2></header>
            <SliceBars slices={byMethod} total={totals.revenue} color="var(--viz-revenue)" empty="אין הכנסות בתקופה" />
          </article>
        </section>

        <section className="ad-card ad-entry" id="new-entry">
          <header className="ad-card-head"><h2>הזנת נתונים</h2><p className="ad-muted">סכומים בשקלים, כפי שמופיעים בקבלה או בסגירת הקופה</p></header>
          <EntryForms today={todayInIsrael()} />
        </section>

        <section className="ad-card">
          <header className="ad-card-head">
            <h2>כל הרשומות בתקופה</h2>
            <p className="ad-muted">{list.length} רשומות · הסכומים בטבלה כפי שהוזנו</p>
          </header>
          <EntriesTable entries={list} />
        </section>

        <section className="ad-card ad-settings">
          <header className="ad-card-head"><h2>הגדרות</h2></header>
          <VatForm rate={vatRate} />
        </section>
      </main>
    </>
  );
}

function SliceBars({ slices, total, color, empty, tag }: { slices: { id: string; label: string; value: number }[]; total: number; color: string; empty: string; tag?: (id: string) => string | undefined }) {
  if (!slices.length) return <p className="ad-muted ad-pad">{empty}</p>;
  const max = Math.max(...slices.map((s) => s.value));
  return (
    <ul className="ad-slices">
      {slices.map((slice) => (
        <li key={slice.id} title={`${slice.label}: ${shekel(slice.value, 2)}`}>
          <div className="ad-slice-top">
            <span>{slice.label}{tag?.(slice.id) && <em>{tag(slice.id)}</em>}</span>
            <b>{shekel(slice.value)} <small>{total ? `${((slice.value / total) * 100).toFixed(0)}%` : ""}</small></b>
          </div>
          <div className="ad-slice-track"><i style={{ width: `${Math.max(2, (slice.value / max) * 100)}%`, background: color }} /></div>
        </li>
      ))}
    </ul>
  );
}
