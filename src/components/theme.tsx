"use client";

import { Moon, Sun, SunMoon } from "lucide-react";
import { useEffect } from "react";

import { STORAGE_KEY, updatePrefs, useHydrated, useStore, type Theme } from "@/lib/store";

/**
 * Runs before paint (inlined in <head>) to apply the saved theme and the
 * "hide calories" preference without a flash.
 */
export const THEME_BOOT_SCRIPT = `(()=>{try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)})||"null");var p=(s&&s.prefs)||{};var t=p.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);if(p.hideCalories)r.dataset.hideCalories="true";}catch(e){}})();`;

export function ThemeSync() {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => root.classList.toggle("dark", prefs.theme === "dark" || (prefs.theme === "system" && mq.matches));
    apply();
    root.dataset.hideCalories = prefs.hideCalories ? "true" : "false";
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs.theme, prefs.hideCalories, hydrated]);
  return null;
}

const NEXT: Record<Theme, Theme> = { system: "light", light: "dark", dark: "system" };

export function ThemeToggle() {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  const theme = hydrated ? prefs.theme : "system";
  const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : SunMoon;
  return (
    <button
      type="button"
      onClick={() => updatePrefs({ theme: NEXT[theme] })}
      className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-muted hover:text-text"
      aria-label={`Theme: ${theme}. Switch to ${NEXT[theme]}.`}
      title={`Theme: ${theme}`}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}
