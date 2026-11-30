"use server";

import { revalidatePath } from "next/cache";
import { requireManager } from "@/lib/admin/users";
import { addEntries, deleteEntry, setVatRate, updateEntry } from "@/lib/admin/finance";
import { categoryById, REVENUE_METHODS, type Entry } from "@/lib/admin/finance-config";
import { isIso } from "@/lib/admin/periods";
import type { FormState } from "./auth-actions";

/** "1,234.50" → 123450 agorot. Returns null for invalid or non-positive input. */
function toAgorot(raw: FormDataEntryValue | null): number | null {
  const text = String(raw ?? "").replace(/[₪,\s]/g, "");
  if (!text) return null;
  if (!/^\d+(\.\d{1,2})?$/.test(text)) return NaN;
  const value = Math.round(Number(text) * 100);
  return value > 0 && value < 100_000_000_00 ? value : NaN;
}

const clean = (raw: FormDataEntryValue | null, max = 120) => String(raw ?? "").trim().slice(0, max);

function validDate(raw: FormDataEntryValue | null): string | null {
  const date = String(raw ?? "");
  return isIso(date) && date >= "2020-01-01" && date <= "2100-12-31" ? date : null;
}

export async function addDailyRevenueAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireManager();
  const date = validDate(form.get("date"));
  if (!date) return { error: "נא לבחור תאריך תקין." };

  const list: Omit<Entry, "id" | "updatedAt">[] = [];
  for (const method of REVENUE_METHODS) {
    const amount = toAgorot(form.get(`m_${method.id}`));
    if (amount === null) continue;
    if (Number.isNaN(amount)) return { error: `הסכום ב"${method.label}" לא תקין.` };
    list.push({ type: "revenue", date, method: method.id, amount, vatIncluded: true, note: clean(form.get("note"), 200) || undefined });
  }
  if (!list.length) return { error: "נא להזין לפחות סכום אחד." };

  await addEntries(list, { uid: user.uid, name: user.name || user.email });
  revalidatePath("/admin");
  return { ok: `נשמרו הכנסות ליום ${date.split("-").reverse().join(".")}.` };
}

export async function addExpenseAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireManager();
  const date = validDate(form.get("date"));
  const category = String(form.get("category") ?? "");
  const amount = toAgorot(form.get("amount"));
  if (!date) return { error: "נא לבחור תאריך תקין." };
  if (!categoryById(category)) return { error: "נא לבחור קטגוריה." };
  if (amount === null || Number.isNaN(amount)) return { error: "נא להזין סכום תקין." };

  await addEntries(
    [{
      type: "expense",
      date,
      category,
      amount,
      vatIncluded: form.get("vatIncluded") === "on",
      supplier: clean(form.get("supplier")) || undefined,
      note: clean(form.get("note"), 200) || undefined,
    }],
    { uid: user.uid, name: user.name || user.email },
  );
  revalidatePath("/admin");
  return { ok: "ההוצאה נשמרה." };
}

export async function updateEntryAction(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireManager();
  const id = String(form.get("id") ?? "");
  const type = form.get("type") === "revenue" ? "revenue" : "expense";
  const date = validDate(form.get("date"));
  const amount = toAgorot(form.get("amount"));
  if (!id || !/^[A-Za-z0-9]{10,40}$/.test(id)) return { error: "רשומה לא נמצאה." };
  if (!date) return { error: "נא לבחור תאריך תקין." };
  if (amount === null || Number.isNaN(amount)) return { error: "נא להזין סכום תקין." };

  const category = String(form.get("category") ?? "");
  const method = String(form.get("method") ?? "");
  if (type === "expense" && !categoryById(category)) return { error: "נא לבחור קטגוריה." };
  if (type === "revenue" && !REVENUE_METHODS.some((m) => m.id === method)) return { error: "נא לבחור אמצעי תשלום." };

  await updateEntry(
    id,
    {
      type,
      date,
      amount,
      vatIncluded: type === "revenue" ? true : form.get("vatIncluded") === "on",
      category: type === "expense" ? category : undefined,
      method: type === "revenue" ? method : undefined,
      supplier: clean(form.get("supplier")) || undefined,
      note: clean(form.get("note"), 200) || undefined,
    },
    { uid: user.uid },
  );
  revalidatePath("/admin");
  return { ok: "הרשומה עודכנה." };
}

export async function deleteEntryAction(id: string): Promise<FormState> {
  await requireManager();
  if (!/^[A-Za-z0-9]{10,40}$/.test(id)) return { error: "רשומה לא נמצאה." };
  await deleteEntry(id);
  revalidatePath("/admin");
  return { ok: "הרשומה נמחקה." };
}

export async function setVatAction(_: FormState, form: FormData): Promise<FormState> {
  await requireManager();
  const rate = Number(String(form.get("vat") ?? "").replace(",", "."));
  if (!Number.isFinite(rate) || rate < 0 || rate > 50) return { error: "שיעור מע״מ לא תקין." };
  await setVatRate(Math.round(rate * 100) / 100);
  revalidatePath("/admin");
  return { ok: `שיעור המע״מ עודכן ל־${rate}%.` };
}
