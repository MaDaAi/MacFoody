"use client";

import { LayoutGrid, List } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { cn } from "@/lib/cn";
import { updatePrefs } from "@/lib/store";

export function ViewToggle({ view }: { view: "grid" | "list" }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const set = (v: "grid" | "list") => {
    const u = new URLSearchParams(params);
    u.set("view", v);
    updatePrefs({ view: v });
    router.replace(`${pathname}?${u}`, { scroll: false });
  };
  return (
    <div role="group" aria-label="Layout" className="flex rounded-xl border border-border bg-surface p-1">
      {(
        [
          ["grid", LayoutGrid, "Grid view"],
          ["list", List, "List view"],
        ] as const
      ).map(([v, Icon, label]) => (
        <button key={v} type="button" onClick={() => set(v)} aria-pressed={view === v} aria-label={label} className={cn("rounded-lg p-2", view === v ? "bg-primary-soft text-primary" : "text-muted")}>
          <Icon className="h-4 w-4" aria-hidden />
        </button>
      ))}
    </div>
  );
}
