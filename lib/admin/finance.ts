import "server-only";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { firestore } from "./firebase";
import { categoryById, DEFAULT_VAT_RATE, EXPENSE_CATEGORIES, REVENUE_METHODS, type Entry } from "./finance-config";

const entries = () => firestore().collection("financeEntries");
const settings = () => firestore().collection("financeSettings").doc("main");

export async function getVatRate(): Promise<number> {
  const snap = await settings().get();
  const rate = snap.data()?.vatRate;
  return typeof rate === "number" && rate >= 0 && rate < 100 ? rate : DEFAULT_VAT_RATE;
}

export async function setVatRate(rate: number) {
  await settings().set({ vatRate: rate }, { merge: true });
}

export async function listEntries(from: string, to: string): Promise<Entry[]> {
  const snap = await entries().where("date", ">=", from).where("date", "<=", to).orderBy("date", "desc").get();
  return snap.docs.map((doc) => {
    const d = doc.data();
    return {
      id: doc.id,
      type: d.type,
      date: d.date,
      amount: d.amount,
      vatIncluded: d.vatIncluded !== false,
      category: d.category,
      method: d.method,
      supplier: d.supplier,
      note: d.note,
      createdByName: d.createdByName,
      updatedAt: d.updatedAt instanceof Timestamp ? d.updatedAt.toMillis() : undefined,
    } satisfies Entry;
  });
}

export async function addEntries(list: Omit<Entry, "id" | "updatedAt">[], by: { uid: string; name: string }) {
  const batch = firestore().batch();
  for (const entry of list) {
    batch.set(entries().doc(), {
      ...entry,
      createdBy: by.uid,
      createdByName: by.name,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
}

export async function updateEntry(id: string, data: Omit<Entry, "id" | "updatedAt">, by: { uid: string }) {
  await entries().doc(id).update({ ...data, updatedBy: by.uid, updatedAt: FieldValue.serverTimestamp() });
}

export async function deleteEntry(id: string) {
  await entries().doc(id).delete();
}

// ───────── Calculations ─────────

export type Totals = {
  revenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number | null;
  opex: number;
  operatingProfit: number;
  operatingMargin: number | null;
  expenses: number;
  days: number;
  activeDays: number;
  avgDailyRevenue: number;
};

/** Amount in agorot, optionally stripped of VAT (when it was entered including VAT). */
export const netOf = (entry: Entry, vatRate: number, excludeVat: boolean) =>
  excludeVat && entry.vatIncluded ? Math.round(entry.amount / (1 + vatRate / 100)) : entry.amount;

export function computeTotals(list: Entry[], vatRate: number, excludeVat: boolean, days: number): Totals {
  let revenue = 0;
  let cogs = 0;
  let opex = 0;
  const revenueDays = new Set<string>();
  for (const entry of list) {
    const amount = netOf(entry, vatRate, excludeVat);
    if (entry.type === "revenue") {
      revenue += amount;
      revenueDays.add(entry.date);
    } else if (categoryById(entry.category ?? "")?.cogs) cogs += amount;
    else opex += amount;
  }
  const grossProfit = revenue - cogs;
  const operatingProfit = grossProfit - opex;
  return {
    revenue,
    cogs,
    grossProfit,
    grossMargin: revenue ? grossProfit / revenue : null,
    opex,
    operatingProfit,
    operatingMargin: revenue ? operatingProfit / revenue : null,
    expenses: cogs + opex,
    days,
    activeDays: revenueDays.size,
    avgDailyRevenue: revenueDays.size ? Math.round(revenue / revenueDays.size) : 0,
  };
}

export type SeriesPoint = { key: string; label: string; revenue: number; expenses: number };

/** Daily buckets for ranges up to ~2 months, monthly buckets beyond that. */
export function computeSeries(list: Entry[], from: string, to: string, vatRate: number, excludeVat: boolean): SeriesPoint[] {
  const monthly = dayDiff(from, to) > 62;
  const buckets = new Map<string, SeriesPoint>();
  const months = ["ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני", "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳"];

  for (let d = new Date(`${from}T00:00:00Z`); d <= new Date(`${to}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const key = monthly ? iso.slice(0, 7) : iso;
    if (!buckets.has(key)) {
      const label = monthly ? `${months[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` : `${d.getUTCDate()}/${d.getUTCMonth() + 1}`;
      buckets.set(key, { key, label, revenue: 0, expenses: 0 });
    }
  }
  for (const entry of list) {
    const bucket = buckets.get(monthly ? entry.date.slice(0, 7) : entry.date);
    if (!bucket) continue;
    const amount = netOf(entry, vatRate, excludeVat);
    if (entry.type === "revenue") bucket.revenue += amount;
    else bucket.expenses += amount;
  }
  return [...buckets.values()];
}

export type Slice = { id: string; label: string; value: number; cogs?: boolean };

export function expensesByCategory(list: Entry[], vatRate: number, excludeVat: boolean): Slice[] {
  return EXPENSE_CATEGORIES.map((c) => ({
    id: c.id,
    label: c.label,
    cogs: c.cogs,
    value: list.filter((e) => e.type === "expense" && e.category === c.id).reduce((s, e) => s + netOf(e, vatRate, excludeVat), 0),
  }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function revenueByMethod(list: Entry[], vatRate: number, excludeVat: boolean): Slice[] {
  return REVENUE_METHODS.map((m) => ({
    id: m.id,
    label: m.label,
    value: list.filter((e) => e.type === "revenue" && (e.method ?? "other") === m.id).reduce((s, e) => s + netOf(e, vatRate, excludeVat), 0),
  }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function dayDiff(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
}
