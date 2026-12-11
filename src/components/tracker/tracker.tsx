"use client";

import { Apple, NotebookTabs, Receipt, Wallet } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { cn } from "@/lib/cn";
import { useHydrated, useStore } from "@/lib/store";
import { Notice, Skeleton } from "../ui";
import { BudgetDashboard } from "./budget-dashboard";
import { BudgetSetupForm } from "./budget-setup";
import { Diary } from "./diary";
import { NutritionDashboard } from "./nutrition";
import { QuickSetup, SimpleBudget } from "./simple-budget";
import { Transactions } from "./transactions";

const TABS = [
  { id: "budget", label: "Money", icon: Wallet },
  { id: "transactions", label: "History", icon: Receipt },
  { id: "nutrition", label: "Nutrition", icon: Apple },
  { id: "diary", label: "Food log", icon: NotebookTabs },
] as const;
type Tab = (typeof TABS)[number]["id"];

export function Tracker() {
  const store = useStore();
  const hydrated = useHydrated();
  const [tab, setTab] = useState<Tab>(() => {
    const h = typeof window === "undefined" ? "" : window.location.hash.slice(1);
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
  const tabs = TABS.filter((t) => !(nutritionOff && (t.id === "nutrition" || t.id === "diary")));

  return (
    <div className="space-y-6">
      <div role="tablist" aria-label="Tracker sections" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            role="tab"
            id={`tab-${id}`}
            aria-selected={tab === id}
            aria-controls={`panel-${id}`}
            type="button"
            onClick={() => select(id)}
            className={cn("inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold", tab === id ? "border-primary bg-primary text-on-primary" : "border-border bg-surface text-muted hover:text-text")}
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
        {tab === "nutrition" && !nutritionOff && <NutritionDashboard store={store} />}
        {tab === "diary" && !nutritionOff && <Diary store={store} />}
      </div>
    </div>
  );
}
