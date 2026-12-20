"use client";

import { Apple, Receipt, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";
import { useHydrated, useStore } from "@/lib/store";
import { Notice, Skeleton } from "../ui";
import { BudgetDashboard } from "./budget-dashboard";
import { BudgetSetupForm } from "./budget-setup";
import { Diary } from "./diary";
import { WeekSummary } from "./nutrition";
import { QuickSetup, SimpleBudget } from "./simple-budget";
import { Transactions } from "./transactions";

const TABS = [
  { id: "budget", label: "Money", icon: Wallet },
  { id: "transactions", label: "History", icon: Receipt },
  { id: "food", label: "Food", icon: Apple },
] as const;
/** Old links (#diary, #nutrition) still open the merged Food tab. */
const ALIASES: Record<string, string> = { diary: "food", nutrition: "food" };
type Tab = (typeof TABS)[number]["id"];

export function Tracker() {
  const store = useStore();
  const hydrated = useHydrated();
  const [tab, setTab] = useState<Tab>(() => {
    const raw = typeof window === "undefined" ? "" : window.location.hash.slice(1);
    const h = ALIASES[raw] ?? raw;
    return (TABS.find((t) => t.id === h)?.id ?? "budget") as Tab;
  });
  const [editingBudget, setEditingBudget] = useState(false);
  const [advanced, setAdvanced] = useState(false);

  const select = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
  };

  if (!hydrated) return <Skeleton className="h-96 w-full" />;
  const nutritionOff = !store.prefs.nutritionEnabled;
  const tabs = TABS.filter((t) => !(nutritionOff && t.id === "food"));

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Tracker sections" className="grid gap-1 rounded-full border border-border bg-surface p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            type="button"
            onClick={() => select(id)}
            className={cn("inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold", tab === id ? "bg-primary text-on-primary" : "text-muted hover:text-text")}
          >
            <Icon className="h-4 w-4" aria-hidden /> {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "budget" &&
          (!advanced ? (
            store.budget ? (
              <SimpleBudget store={store} onAdvanced={() => setAdvanced(true)} />
            ) : (
              <QuickSetup onAdvanced={() => setAdvanced(true)} />
            )
          ) : (
            <div className="space-y-4">
              <button type="button" onClick={() => setAdvanced(false)} className="text-sm font-semibold text-primary hover:underline">
                ← Back to simple view
              </button>
              {!store.budget || editingBudget ? (
                <>
                  {!store.budget && (
                    <Notice className="mb-4" title="Private by design">
                      Your balances, purchases and diary are stored only on this device. Export or delete them anytime in <Link href="/settings">Settings</Link>.
                    </Notice>
                  )}
                  <BudgetSetupForm existing={store.budget} onDone={() => setEditingBudget(false)} />
                </>
              ) : (
                <BudgetDashboard store={store} onEdit={() => setEditingBudget(true)} />
              )}
            </div>
          ))}
        {tab === "transactions" && <Transactions store={store} />}
        {tab === "food" && !nutritionOff && (
          <div className="space-y-8">
            <Diary store={store} />
            <WeekSummary store={store} />
            <p className="text-xs text-muted">
              Not medical advice. Nutrition comes from McMaster&apos;s published data. You can hide calories or turn this off in <Link href="/settings" className="underline">Settings</Link>.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
