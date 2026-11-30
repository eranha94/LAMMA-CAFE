// Shared (client + server) definitions for the finance dashboard.

export type EntryType = "revenue" | "expense";

export type ExpenseCategory = {
  id: string;
  label: string;
  /** Cost of goods sold: counts against gross profit. */
  cogs: boolean;
  /** Typical VAT treatment, pre-selected in the form. */
  vatDefault: boolean;
};

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  { id: "raw", label: "חומרי גלם ומזון", cogs: true, vatDefault: true },
  { id: "drinks", label: "משקאות ומוצרים למכירה", cogs: true, vatDefault: true },
  { id: "packaging", label: "אריזות וחד־פעמי", cogs: true, vatDefault: true },
  { id: "salaries", label: "משכורות ושכר עובדים", cogs: false, vatDefault: false },
  { id: "rent", label: "שכירות", cogs: false, vatDefault: true },
  { id: "utilities", label: "חשמל, מים וגז", cogs: false, vatDefault: true },
  { id: "taxes", label: "ארנונה ואגרות", cogs: false, vatDefault: false },
  { id: "equipment", label: "ציוד ותחזוקה", cogs: false, vatDefault: true },
  { id: "marketing", label: "שיווק ופרסום", cogs: false, vatDefault: true },
  { id: "fees", label: "עמלות סליקה ובנק", cogs: false, vatDefault: false },
  { id: "services", label: "הנהלת חשבונות ושירותים", cogs: false, vatDefault: true },
  { id: "other", label: "אחר", cogs: false, vatDefault: true },
];

export const REVENUE_METHODS = [
  { id: "credit", label: "אשראי" },
  { id: "cash", label: "מזומן" },
  { id: "apps", label: "ביט / פייבוקס" },
  { id: "vouchers", label: "סיבוס / תן ביס" },
  { id: "delivery", label: "וולט / משלוחים" },
  { id: "other", label: "אחר" },
] as const;

export const DEFAULT_VAT_RATE = 18;

export const categoryById = (id: string) => EXPENSE_CATEGORIES.find((c) => c.id === id);
export const methodLabel = (id: string) => REVENUE_METHODS.find((m) => m.id === id)?.label ?? "אחר";

export type Entry = {
  id: string;
  type: EntryType;
  date: string; // YYYY-MM-DD
  amount: number; // agorot, as entered
  vatIncluded: boolean;
  category?: string; // expense
  method?: string; // revenue
  supplier?: string;
  note?: string;
  createdByName?: string;
  updatedAt?: number;
};

export const shekel = (agorot: number, digits = 0) =>
  `₪${(agorot / 100).toLocaleString("he-IL", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
