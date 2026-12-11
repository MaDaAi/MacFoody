"use client";

import { Download, Pencil, Plus, Search, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import type { PaymentMethod } from "@/lib/budget";
import { formatCents, parseDollars } from "@/lib/money";
import { setStore, uid, type Store, type Transaction, type TxItem } from "@/lib/store";
import { LOCATIONS } from "@/lib/locations";
import { campusDateOf } from "@/lib/time";
import { buildTransaction, currentBalances, foodValue, toCsv } from "@/lib/tracker";
import { Button, Card, EmptyState, Notice } from "../ui";

const METHOD_LABELS: Record<PaymentMethod, string> = {
  meal_plan: "Meal plan (Basic)",
  flex: "Flex",
  topup: "Basic top-up",
  commuter: "Mac Express",
  card: "Card",
  cash: "Cash",
};
const COLORS = ["var(--primary)", "var(--accent)", "var(--success)", "#6366f1", "#0ea5e9", "#a855f7", "#f97316", "#64748b"];

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Parses MacFoody's own CSV export format (the only import format we support). */
export function parseCsvImport(text: string): { date: string; time: string; location: string; items: string; total: number; method: string; category: string; notes: string }[] {
  const lines = text.replace(/\r/g, "").split("\n").filter(Boolean);
  const header = lines.shift()?.split(",") ?? [];
  if (header.slice(0, 4).join(",") !== "date,time,location,items") throw new Error("Unsupported file. Import a CSV exported from MacFoody.");
  const parseLine = (line: string) => {
    const out: string[] = [];
    let cur = "";
    let q = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) {
        if (c === '"' && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === ",") {
        out.push(cur);
        cur = "";
      } else cur += c;
    }
    out.push(cur);
    return out.map((v) => (v.startsWith("'") ? v.slice(1) : v));
  };
  return lines.slice(0, 5000).map((l) => {
    const c = parseLine(l);
    const total = parseDollars(c[6] ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c[0]) || total == null) throw new Error("A row in the file is malformed.");
    return { date: c[0], time: c[1] || "12:00", location: c[2], items: c[3], total, method: c[7], category: c[11] || "meal", notes: c[12] ?? "" };
  });
}

export function Transactions({ store }: { store: Store }) {
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Transaction | "new" | null>(null);
  const [importMsg, setImportMsg] = useState<string | null>(null);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...store.transactions]
      .sort((a, b) => b.at.localeCompare(a.at))
      .filter((t) => !q || `${t.locationName ?? ""} ${t.items.map((i) => i.name).join(" ")} ${t.notes ?? ""} ${t.category}`.toLowerCase().includes(q));
  }, [store.transactions, query]);

  const byLocation = useMemo(() => {
    const m = new Map<string, number>();
    store.transactions.forEach((t) => m.set(t.locationName ?? "Other", (m.get(t.locationName ?? "Other") ?? 0) + foodValue(t)));
    return [...m.entries()].map(([name, v]) => ({ name, value: v / 100 })).sort((a, b) => b.value - a.value).slice(0, 8);
  }, [store.transactions]);
  const byCategory = useMemo(() => {
    const m = new Map<string, number>();
    store.transactions.forEach((t) => m.set(t.category, (m.get(t.category) ?? 0) + foodValue(t)));
    return [...m.entries()].map(([name, v]) => ({ name, value: v / 100 }));
  }, [store.transactions]);

  async function importFile(file: File) {
    try {
      if (file.size > 2_000_000) throw new Error("File is too large.");
      const rows = parseCsvImport(await file.text());
      setStore((s) => {
        let balances = currentBalances(s);
        const txs: Transaction[] = [];
        for (const r of rows) {
          const method = (Object.keys(METHOD_LABELS) as PaymentMethod[]).includes(r.method as PaymentMethod) ? (r.method as PaymentMethod) : "card";
          const tx = buildTransaction({
            id: uid(),
            at: new Date(`${r.date}T${r.time}:00`).toISOString(),
            items: [{ name: r.items.slice(0, 200) || "Imported purchase", priceCents: r.total, qty: 1 }],
            method,
            taxable: false,
            balances,
            locationName: r.location.slice(0, 80) || undefined,
            category: (["meal", "snack", "drink", "grocery", "other"].includes(r.category) ? r.category : "other") as Transaction["category"],
            notes: r.notes.slice(0, 500),
            planType: s.budget?.planType,
          });
          balances = currentBalances({ budget: s.budget, transactions: [...s.transactions, ...txs, tx] });
          txs.push(tx);
        }
        return { ...s, transactions: [...s.transactions, ...txs] };
      });
      setImportMsg(`Imported ${rows.length} transactions.`);
    } catch (e) {
      setImportMsg((e as Error).message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search transactions" aria-label="Search transactions" className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-sm" />
        </div>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="h-4 w-4" aria-hidden /> Add purchase
        </Button>
        <Button size="sm" variant="secondary" disabled={!store.transactions.length} onClick={() => download(`macfoody-transactions-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(store.transactions), "text/csv")}>
          <Download className="h-4 w-4" aria-hidden /> CSV
        </Button>
        <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2">
          <Upload className="h-4 w-4" aria-hidden /> Import
          <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        </label>
      </div>
      {importMsg && <Notice>{importMsg}</Notice>}
      {editing && <TxForm store={store} tx={editing === "new" ? null : editing} onDone={() => setEditing(null)} />}

      {store.transactions.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {[
            ["By location", byLocation],
            ["By category", byCategory],
          ].map(([title, data]) => (
            <Card key={title as string} className="p-5">
              <h3 className="font-display text-lg font-bold">{title as string}</h3>
              <div className="flex items-center gap-4">
                <div className="h-40 w-40 shrink-0" role="img" aria-label={`Spending ${(title as string).toLowerCase()}`}>
                  <ResponsiveContainer>
                    <PieChart>
                      <Pie data={data as { name: string; value: number }[]} dataKey="value" nameKey="name" innerRadius={38} outerRadius={64} paddingAngle={2}>
                        {(data as { name: string }[]).map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `$${Number(v).toFixed(2)}`} contentStyle={{ background: "var(--surface)", border: "1px solid var(--border)", borderRadius: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="min-w-0 space-y-1 text-sm">
                  {(data as { name: string; value: number }[]).map((d, i) => (
                    <li key={d.name} className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span className="truncate">{d.name}</span>
                      <span className="ml-auto tabular-nums text-muted">${d.value.toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          ))}
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState title={store.transactions.length ? "No matches" : "No purchases yet"}>Log a purchase from any dish page, or add a custom one here.</EmptyState>
      ) : (
        <Card>
          <ul className="divide-y divide-border">
            {list.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-3 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{t.items.map((i) => `${i.qty > 1 ? `${i.qty}× ` : ""}${i.name}`).join(", ")}</p>
                  <p className="text-xs text-muted">
                    {campusDateOf(t.at)} · {t.locationName ?? "Other"} · {METHOD_LABELS[t.method]}
                    {t.method === "meal_plan" && ` · Basic ${formatCents(t.allocation.deductions.basic ?? 0)} / Overhead ${formatCents(t.allocation.deductions.overhead ?? 0)}`}
                    {t.allocation.taxCents > 0 && ` · incl. ${formatCents(t.allocation.taxCents)} tax`}
                  </p>
                  {t.notes && <p className="text-xs text-muted">{t.notes}</p>}
                </div>
                <span className="font-display font-bold tabular-nums">{formatCents(t.allocation.totalCents)}</span>
                <button type="button" onClick={() => setEditing(t)} aria-label="Edit transaction" className="text-muted hover:text-text">
                  <Pencil className="h-4 w-4" />
                </button>
                <button type="button" onClick={() => confirm("Delete this transaction?") && setStore((s) => ({ ...s, transactions: s.transactions.filter((x) => x.id !== t.id) }))} aria-label="Delete transaction" className="text-muted hover:text-danger">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}

function nowLocal(iso?: string) {
  const d = iso ? new Date(iso) : new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

function TxForm({ store, tx, onDone }: { store: Store; tx: Transaction | null; onDone: () => void }) {
  const defaultMethod: PaymentMethod = store.budget?.planType === "residence" ? "meal_plan" : store.budget?.planType === "commuter" ? "commuter" : "card";
  const [items, setItems] = useState<{ name: string; price: string; qty: number; foodId?: string }[]>(
    tx ? tx.items.map((i) => ({ name: i.name, price: (i.priceCents / 100).toFixed(2), qty: i.qty, foodId: i.foodId })) : [{ name: "", price: "", qty: 1 }],
  );
  const [at, setAt] = useState(nowLocal(tx?.at));
  const [loc, setLoc] = useState(tx?.locationSlug ?? "");
  const [method, setMethod] = useState<PaymentMethod>(tx?.method ?? defaultMethod);
  const [taxable, setTaxable] = useState(tx?.taxable ?? true);
  const [category, setCategory] = useState<Transaction["category"]>(tx?.category ?? "meal");
  const [notes, setNotes] = useState(tx?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  function save() {
    const parsed: TxItem[] = [];
    for (const i of items) {
      const c = parseDollars(i.price);
      if (!i.name.trim() || c == null || c < 0) {
        setError("Each item needs a name and a valid price.");
        return;
      }
      parsed.push({ name: i.name.trim().slice(0, 120), priceCents: c, qty: Math.max(1, Math.min(50, i.qty)), foodId: i.foodId });
    }
    const location = LOCATIONS.find((l) => l.slug === loc);
    setStore((s) => {
      const others = s.transactions.filter((x) => x.id !== tx?.id);
      const next = buildTransaction({
        id: tx?.id ?? uid(),
        at: new Date(at).toISOString(),
        items: parsed,
        method,
        taxable,
        balances: currentBalances({ budget: s.budget, transactions: others }),
        locationSlug: location?.slug,
        locationName: location?.name,
        category,
        notes: notes.trim().slice(0, 500) || undefined,
        planType: s.budget?.planType,
      });
      return { ...s, transactions: [...others, next] };
    });
    onDone();
  }

  return (
    <Card className="p-5">
      <h3 className="font-display text-lg font-bold">{tx ? "Edit purchase" : "Add a purchase"}</h3>
      <form
        className="mt-3 space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_6rem_4rem_auto] items-end gap-2">
            <label className="text-xs text-muted">
              Item
              <input value={it.name} onChange={(e) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text" required />
            </label>
            <label className="text-xs text-muted">
              Price $
              <input inputMode="decimal" value={it.price} onChange={(e) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text" required />
            </label>
            <label className="text-xs text-muted">
              Qty
              <input type="number" min={1} max={50} value={it.qty} onChange={(e) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, qty: Number(e.target.value) || 1 } : x)))} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2 text-sm text-text" />
            </label>
            <button type="button" disabled={items.length === 1} onClick={() => setItems((xs) => xs.filter((_, j) => j !== i))} aria-label="Remove item" className="mb-2 text-muted hover:text-danger disabled:opacity-30">
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button size="sm" variant="ghost" onClick={() => setItems((xs) => [...xs, { name: "", price: "", qty: 1 }])}>
          <Plus className="h-4 w-4" aria-hidden /> Another item
        </Button>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="font-semibold">When</span>
            <input type="datetime-local" value={at} onChange={(e) => setAt(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2" required />
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Where</span>
            <select value={loc} onChange={(e) => setLoc(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2">
              <option value="">Other / off campus</option>
              {LOCATIONS.map((l) => (
                <option key={l.slug} value={l.slug}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Paid with</span>
            <select value={method} onChange={(e) => setMethod(e.target.value as PaymentMethod)} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2">
              {(Object.keys(METHOD_LABELS) as PaymentMethod[]).map((m) => (
                <option key={m} value={m}>
                  {METHOD_LABELS[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="font-semibold">Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value as Transaction["category"])} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2">
              {["meal", "snack", "drink", "grocery", "other"].map((c) => (
                <option key={c} value={c}>
                  {c[0].toUpperCase() + c.slice(1)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {method !== "meal_plan" && method !== "topup" && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={taxable} onChange={(e) => setTaxable(e.target.checked)} className="h-4 w-4 accent-[var(--primary)]" />
            Prices are before tax; add 13% HST
          </label>
        )}
        <label className="block text-sm">
          <span className="font-semibold">Notes</span>
          <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} className="mt-1 h-10 w-full rounded-lg border border-border bg-bg px-2" />
        </label>
        {error && <p className="text-sm text-danger">{error}</p>}
        <div className="flex gap-2">
          <Button type="submit">Save</Button>
          <Button variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
