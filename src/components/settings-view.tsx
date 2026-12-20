"use client";

import { Download, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { clearStore, migrate, setStore, updatePrefs, useHydrated, useStore } from "@/lib/store";
import { SignOutButton } from "./account";
import { WELCOME_KEY } from "./daily-welcome";
import { chooseTheme } from "./theme";
import { useAuth } from "@/lib/supabase/use-auth";
import { Button, Card, Notice, Skeleton } from "./ui";

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-semibold">{label}</span>
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--primary)]" />
    </label>
  );
}

/** The once-a-day "Today at Mac" card; "Don't show this again" on the card turns this off. */
function WelcomeToggle() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_KEY) !== "off";
    } catch {
      return true;
    }
  });
  return (
    <Toggle
      label="Daily welcome card"
      hint="A quick look at today's menu the first time you open the app each day."
      checked={on}
      onChange={(v) => {
        try {
          // Back on: clear the key so it can show again (today's card shows next time you open the home page).
          if (v) localStorage.removeItem(WELCOME_KEY);
          else localStorage.setItem(WELCOME_KEY, "off");
        } catch {
          /* storage blocked */
        }
        setOn(v);
      }}
    />
  );
}

export function SettingsView() {
  const store = useStore();
  const hydrated = useHydrated();
  const [msg, setMsg] = useState<string | null>(null);
  if (!hydrated) return <Skeleton className="h-96 w-full" />;
  const { prefs } = store;

  return (
    <div className="space-y-6">
      <Card className="divide-y divide-border px-5">
        <div className="py-4">
          <h2 className="font-display text-lg font-bold">Appearance</h2>
          <div role="radiogroup" aria-label="Theme" className="mt-2 flex flex-wrap gap-2">
            {(
              [
                ["system", "Match my phone"],
                ["light", "Light"],
                ["dark", "Dark"],
              ] as const
            ).map(([t, label]) => (
              <label key={t} className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm ${prefs.theme === t ? "border-primary bg-primary-soft font-semibold text-primary" : "border-border"}`}>
                <input type="radio" name="theme" className="sr-only" checked={prefs.theme === t} onChange={() => chooseTheme(t)} />
                {label}
              </label>
            ))}
          </div>
        </div>
        <div className="py-1">
          <WelcomeToggle />
        </div>
        <div className="py-2">
          <Link href="/settings/dietary" className="block py-2 text-sm font-semibold text-primary hover:underline">
            Dietary profile &amp; allergens →
          </Link>
          <Link href="/settings/notifications" className="block py-2 text-sm font-semibold text-primary hover:underline">
            Notifications →
          </Link>
        </div>
      </Card>

      <AccountSection />

      <Card className="divide-y divide-border px-5">
        <div className="py-4">
          <h2 className="font-display text-lg font-bold">Nutrition</h2>
          <p className="text-xs text-muted">Tracking is optional. MacFoody is not a medical app.</p>
        </div>
        <Toggle label="Nutrition tracking" hint="Turn off to hide the food diary and nutrition dashboard." checked={prefs.nutritionEnabled} onChange={(v) => updatePrefs({ nutritionEnabled: v })} />
        <Toggle label="Hide calorie numbers" hint="Hides calories everywhere in the app, including menus." checked={prefs.hideCalories} onChange={(v) => updatePrefs({ hideCalories: v })} />
        <Toggle label="I'm under 18" hint="Turns off calorie goals." checked={prefs.under18} onChange={(v) => updatePrefs({ under18: v })} />
        <Toggle label="Highlight high-protein options" hint="Used for personalised picks." checked={prefs.proteinFocus} onChange={(v) => updatePrefs({ proteinFocus: v })} />
      </Card>

      <Card className="space-y-4 p-5">
        <h2 className="font-display text-lg font-bold">Your data on this device</h2>
        <p className="text-sm text-muted">Your tracker, diary, favourites and preferences are stored in this browser only. They aren&apos;t sent to MacFoody&apos;s servers. Clearing browser data deletes them, so export a backup first.</p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), app: "MacFoody", data: store }, null, 2)], { type: "application/json" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = `macfoody-backup-${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
            }}
          >
            <Download className="h-4 w-4" aria-hidden /> Export backup
          </Button>
          <label className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold hover:bg-surface-2">
            <Upload className="h-4 w-4" aria-hidden /> Restore backup
            <input
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                try {
                  if (f.size > 5_000_000) throw new Error();
                  const parsed = JSON.parse(await f.text());
                  if (!confirm("Replace the data on this device with this backup?")) return;
                  setStore(() => migrate(parsed.data ?? parsed));
                  setMsg("Backup restored.");
                } catch {
                  setMsg("That file isn't a valid MacFoody backup.");
                }
              }}
            />
          </label>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (confirm("Delete all MacFoody data on this device? This can't be undone.")) {
                clearStore();
                setMsg("All local data deleted.");
              }
            }}
          >
            <Trash2 className="h-4 w-4" aria-hidden /> Delete local data
          </Button>
        </div>
        {msg && <Notice>{msg}</Notice>}
        <p className="text-xs text-muted">
          Community data (reviews, photos) can be exported or deleted from your <Link href="/profile" className="underline">profile</Link>. See the <Link href="/privacy" className="underline">privacy policy</Link>.
        </p>
      </Card>
    </div>
  );
}

function AccountSection() {
  const { configured, user, profile } = useAuth();
  if (!configured) return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div>
        <h2 className="font-display text-lg font-bold">Account</h2>
        <p className="text-sm text-muted">{user ? `Signed in as @${profile?.username ?? user.email}` : "You're not signed in."}</p>
      </div>
      {user ? (
        <SignOutButton />
      ) : (
        <Link href="/auth" className="inline-flex h-11 items-center rounded-xl bg-primary px-4 text-sm font-semibold text-on-primary">
          Sign in
        </Link>
      )}
    </Card>
  );
}
