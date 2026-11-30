"use client";

import { useCallback, useMemo, useState, useTransition } from "react";
import { categoryById, EXPENSE_CATEGORIES, methodLabel, REVENUE_METHODS, shekel, type Entry } from "@/lib/admin/finance-config";
import type { SeriesPoint } from "@/lib/admin/finance";
import { addDailyRevenueAction, addExpenseAction, deleteEntryAction, setVatAction, updateEntryAction } from "./finance-actions";
import { ActionForm } from "./ui";

// ───────── Revenue vs expenses chart ─────────

function niceMax(value: number) {
  if (value <= 0) return 100_00;
  const exp = Math.pow(10, Math.floor(Math.log10(value)));
  const steps = [1, 2, 2.5, 5, 10];
  for (const s of steps) if (value <= s * exp) return s * exp;
  return 10 * exp;
}

const compact = (agorot: number) => {
  const v = agorot / 100;
  if (v >= 1000) return `₪${(v / 1000).toLocaleString("he-IL", { maximumFractionDigits: 1 })}K`;
  return `₪${Math.round(v)}`;
};

export function BarsChart({ data }: { data: SeriesPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 900;
  const H = 300;
  const pad = { top: 16, right: 56, bottom: 34, left: 8 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;
  const max = niceMax(Math.max(...data.map((d) => Math.max(d.revenue, d.expenses)), 0));
  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => t * max);
  const band = innerW / Math.max(data.length, 1);
  const barW = Math.max(2, Math.min(22, band * 0.34));
  const y = (v: number) => pad.top + innerH - (v / max) * innerH;
  const labelEvery = Math.ceil(data.length / 12);
  // RTL reading order: earliest bucket on the right.
  const x = (i: number) => pad.left + innerW - (i + 0.5) * band;
  const point = hover !== null ? data[hover] : null;

  return (
    <div className="ad-chart">
      <div className="ad-legend" aria-hidden="true">
        <span><i style={{ background: "var(--viz-revenue)" }} />הכנסות</span>
        <span><i style={{ background: "var(--viz-expense)" }} />הוצאות</span>
      </div>
      <div className="ad-chart-wrap">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="גרף הכנסות מול הוצאות" onMouseLeave={() => setHover(null)}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.left} x2={W - pad.right} y1={y(t)} y2={y(t)} className={t === 0 ? "ad-axis" : "ad-gridline"} />
              <text x={W - pad.right + 8} y={y(t) + 4} className="ad-tick" textAnchor="start">{compact(t)}</text>
            </g>
          ))}
          {data.map((d, i) => {
            const cx = x(i);
            return (
              <g key={d.key} className={hover === i ? "is-hover" : ""}>
                <rect x={cx - band / 2} y={pad.top} width={band} height={innerH} className="ad-hit" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} tabIndex={0} aria-label={`${d.label}: הכנסות ${shekel(d.revenue)}, הוצאות ${shekel(d.expenses)}`} />
                {d.revenue > 0 && <path d={roundedTop(cx + 1, y(d.revenue), barW, pad.top + innerH - y(d.revenue))} fill="var(--viz-revenue)" pointerEvents="none" />}
                {d.expenses > 0 && <path d={roundedTop(cx - 1 - barW, y(d.expenses), barW, pad.top + innerH - y(d.expenses))} fill="var(--viz-expense)" pointerEvents="none" />}
                {i % labelEvery === 0 && <text x={cx} y={H - 12} className="ad-tick" textAnchor="middle">{d.label}</text>}
              </g>
            );
          })}
        </svg>
        {point && hover !== null && (
          <div className="ad-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
            <b>{point.label}</b>
            <span><i style={{ background: "var(--viz-revenue)" }} />הכנסות <em>{shekel(point.revenue)}</em></span>
            <span><i style={{ background: "var(--viz-expense)" }} />הוצאות <em>{shekel(point.expenses)}</em></span>
            <span className="ad-tip-net">נטו <em>{shekel(point.revenue - point.expenses)}</em></span>
          </div>
        )}
      </div>
      <details className="ad-table-view">
        <summary>הצגה כטבלה</summary>
        <table className="ad-table">
          <thead><tr><th>תקופה</th><th>הכנסות</th><th>הוצאות</th><th>נטו</th></tr></thead>
          <tbody>
            {data.filter((d) => d.revenue || d.expenses).map((d) => (
              <tr key={d.key}><td>{d.label}</td><td>{shekel(d.revenue)}</td><td>{shekel(d.expenses)}</td><td>{shekel(d.revenue - d.expenses)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}

/** Bar with 4px rounded top, square at the baseline. */
function roundedTop(x: number, y: number, w: number, h: number) {
  const r = Math.min(4, w / 2, h);
  return `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + w - r} Q${x + w},${y} ${x + w},${y + r} V${y + h} Z`;
}

// ───────── Entry forms ─────────

export function EntryForms({ today }: { today: string }) {
  const [tab, setTab] = useState<"revenue" | "expense">("revenue");
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0].id);
  const [vat, setVat] = useState(EXPENSE_CATEGORIES[0].vatDefault);

  return (
    <div>
      <div className="ad-tabs" role="tablist">
        <button role="tab" aria-selected={tab === "revenue"} className={tab === "revenue" ? "is-on" : ""} onClick={() => setTab("revenue")}>סגירת יום · הכנסות</button>
        <button role="tab" aria-selected={tab === "expense"} className={tab === "expense" ? "is-on" : ""} onClick={() => setTab("expense")}>הוצאה</button>
      </div>

      {tab === "revenue" ? (
        <ActionForm action={addDailyRevenueAction} submit="שמירת הכנסות היום" pending="שומר…" className="ad-form ad-form-grid" resetOnSuccess>
          <label className="ad-field ad-span-all ad-narrow">
            <span>תאריך</span>
            <input type="date" name="date" defaultValue={today} max={today} required />
          </label>
          {REVENUE_METHODS.map((m) => (
            <label key={m.id} className="ad-field">
              <span>{m.label}</span>
              <input name={`m_${m.id}`} inputMode="decimal" placeholder="0" dir="ltr" className="ad-money" />
            </label>
          ))}
          <label className="ad-field ad-span-all">
            <span>הערה (לא חובה)</span>
            <input name="note" maxLength={200} placeholder="למשל: אירוע פרטי, יום גשום" />
          </label>
          <p className="ad-hint ad-span-all">הסכומים כוללים מע״מ, כמו בסגירת הקופה (דוח Z). נשמרת רשומה נפרדת לכל אמצעי תשלום.</p>
        </ActionForm>
      ) : (
        <ActionForm action={addExpenseAction} submit="שמירת הוצאה" pending="שומר…" className="ad-form ad-form-grid" resetOnSuccess>
          <label className="ad-field">
            <span>תאריך</span>
            <input type="date" name="date" defaultValue={today} required />
          </label>
          <label className="ad-field">
            <span>קטגוריה</span>
            <select
              name="category"
              value={category}
              onChange={(event) => {
                setCategory(event.target.value);
                setVat(categoryById(event.target.value)?.vatDefault ?? true);
              }}
            >
              <optgroup label="עלות מכר">
                {EXPENSE_CATEGORIES.filter((c) => c.cogs).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </optgroup>
              <optgroup label="הוצאות תפעול">
                {EXPENSE_CATEGORIES.filter((c) => !c.cogs).map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </optgroup>
            </select>
          </label>
          <label className="ad-field">
            <span>סכום</span>
            <input name="amount" inputMode="decimal" placeholder="0.00" dir="ltr" className="ad-money" required />
          </label>
          <label className="ad-field">
            <span>ספק (לא חובה)</span>
            <input name="supplier" maxLength={120} />
          </label>
          <label className="ad-field ad-span-all">
            <span>הערה (לא חובה)</span>
            <input name="note" maxLength={200} placeholder="מספר חשבונית, פירוט" />
          </label>
          <label className="ad-check ad-span-all">
            <input type="checkbox" name="vatIncluded" checked={vat} onChange={(event) => setVat(event.target.checked)} />
            <span>הסכום כולל מע״מ</span>
            <small>(משכורות, ארנונה ועמלות בנק בדרך כלל ללא מע״מ)</small>
          </label>
        </ActionForm>
      )}
    </div>
  );
}

// ───────── Entries table ─────────

export function EntriesTable({ entries }: { entries: Entry[] }) {
  const [filter, setFilter] = useState<"all" | "revenue" | "expense">("all");
  const [editing, setEditing] = useState<Entry | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  const shown = useMemo(() => entries.filter((e) => filter === "all" || e.type === filter), [entries, filter]);
  const closeEdit = useCallback(() => setEditing(null), []);

  const remove = (id: string) =>
    startTransition(async () => {
      const result = await deleteEntryAction(id);
      setMessage(result.error ?? result.ok ?? null);
      setConfirming(null);
    });

  return (
    <div>
      <div className="ad-chips ad-chips-sm" role="group" aria-label="סינון רשומות">
        {(["all", "revenue", "expense"] as const).map((f) => (
          <button key={f} className={filter === f ? "is-on" : ""} onClick={() => setFilter(f)}>
            {f === "all" ? "הכל" : f === "revenue" ? "הכנסות" : "הוצאות"}
          </button>
        ))}
      </div>
      {message && <p className="ad-msg is-ok" role="status">{message}</p>}
      {shown.length === 0 ? (
        <p className="ad-muted ad-pad">אין רשומות להצגה.</p>
      ) : (
        <div className="ad-table-scroll">
          <table className="ad-table">
            <thead>
              <tr><th>תאריך</th><th>סוג</th><th>פירוט</th><th>ספק / הערה</th><th>סכום</th><th>מע״מ</th><th aria-label="פעולות" /></tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id}>
                  <td className="ad-nowrap">{e.date.split("-").reverse().join(".")}</td>
                  <td><span className={`ad-pill ${e.type === "revenue" ? "is-rev" : "is-exp"}`}>{e.type === "revenue" ? "הכנסה" : "הוצאה"}</span></td>
                  <td>{e.type === "revenue" ? methodLabel(e.method ?? "other") : categoryById(e.category ?? "")?.label ?? "—"}</td>
                  <td className="ad-muted">{[e.supplier, e.note].filter(Boolean).join(" · ") || "—"}</td>
                  <td className="ad-nowrap ad-num">{shekel(e.amount, 2)}</td>
                  <td className="ad-muted">{e.vatIncluded ? "כולל" : "ללא"}</td>
                  <td className="ad-actions">
                    <button className="ad-link" onClick={() => setEditing(e)}>עריכה</button>
                    {confirming === e.id ? (
                      <>
                        <button className="ad-link is-danger" disabled={busy} onClick={() => remove(e.id)}>למחוק?</button>
                        <button className="ad-link" onClick={() => setConfirming(null)}>ביטול</button>
                      </>
                    ) : (
                      <button className="ad-link is-danger" onClick={() => setConfirming(e.id)}>מחיקה</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <EditDialog entry={editing} onClose={closeEdit} />}
    </div>
  );
}

function EditDialog({ entry, onClose }: { entry: Entry; onClose: () => void }) {
  const [vat, setVat] = useState(entry.vatIncluded);
  return (
    <div className="ad-dialog" role="dialog" aria-modal="true" aria-label="עריכת רשומה" onClick={onClose}>
      <div className="ad-dialog-card" onClick={(event) => event.stopPropagation()}>
        <header className="ad-card-head">
          <h2>עריכת {entry.type === "revenue" ? "הכנסה" : "הוצאה"}</h2>
          <button className="ad-link" onClick={onClose} aria-label="סגירה">✕</button>
        </header>
        <ActionForm action={updateEntryAction} submit="שמירת שינויים" pending="שומר…" className="ad-form ad-form-grid" onSuccess={onClose}>
          <input type="hidden" name="id" value={entry.id} />
          <input type="hidden" name="type" value={entry.type} />
          <label className="ad-field">
            <span>תאריך</span>
            <input type="date" name="date" defaultValue={entry.date} required />
          </label>
          {entry.type === "revenue" ? (
            <label className="ad-field">
              <span>אמצעי תשלום</span>
              <select name="method" defaultValue={entry.method ?? "other"}>
                {REVENUE_METHODS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </label>
          ) : (
            <label className="ad-field">
              <span>קטגוריה</span>
              <select name="category" defaultValue={entry.category}>
                {EXPENSE_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          )}
          <label className="ad-field">
            <span>סכום</span>
            <input name="amount" inputMode="decimal" defaultValue={(entry.amount / 100).toFixed(2)} dir="ltr" className="ad-money" required />
          </label>
          {entry.type === "expense" && (
            <label className="ad-field">
              <span>ספק</span>
              <input name="supplier" defaultValue={entry.supplier ?? ""} maxLength={120} />
            </label>
          )}
          <label className="ad-field ad-span-all">
            <span>הערה</span>
            <input name="note" defaultValue={entry.note ?? ""} maxLength={200} />
          </label>
          {entry.type === "expense" && (
            <label className="ad-check ad-span-all">
              <input type="checkbox" name="vatIncluded" checked={vat} onChange={(event) => setVat(event.target.checked)} />
              <span>הסכום כולל מע״מ</span>
            </label>
          )}
        </ActionForm>
      </div>
    </div>
  );
}

export function VatForm({ rate }: { rate: number }) {
  return (
    <ActionForm action={setVatAction} submit="עדכון" className="ad-form ad-form-inline">
      <label className="ad-field">
        <span>שיעור מע״מ (%) לחישוב סכומים לפני מע״מ</span>
        <input name="vat" defaultValue={String(rate)} inputMode="decimal" dir="ltr" className="ad-money" required />
      </label>
    </ActionForm>
  );
}
