"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect } from "react";

import { STORAGE_KEY, updatePrefs, useHydrated, useStore } from "@/lib/store";

/**
 * Runs before paint (inlined in <head>) to apply the saved theme and the
 * "hide calories" preference without a flash.
 */
export const THEME_BOOT_SCRIPT = `(()=>{try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  STORAGE_KEY,
)})||"null");var p=(s&&s.prefs)||{};var t=p.theme||"system";var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var r=document.documentElement;r.classList.toggle("dark",d);var c=getComputedStyle(r).getPropertyValue("--bg").trim();if(c)document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.removeAttribute("media");m.setAttribute("content",c)});if(p.hideCalories)r.dataset.hideCalories="true";}catch(e){}})();`;

/**
 * Phones colour the status bar / browser chrome from <meta name="theme-color">.
 * Next renders one per system colour scheme, so it follows the phone, not the
 * app's own light/dark choice. Point every one at the page background instead.
 */
function syncThemeColor() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  if (!bg) return;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    if (m.content === bg && !m.hasAttribute("media")) return;
    m.removeAttribute("media");
    m.content = bg;
    // iOS Safari ignores a changed content value until the tag is re-inserted,
    // so move the same element back into place to make it re-read the colour.
    const parent = m.parentNode;
    if (parent) parent.insertBefore(m, m.nextSibling);
  });
}

export function ThemeSync() {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.classList.toggle("dark", prefs.theme === "dark" || (prefs.theme === "system" && mq.matches));
      syncThemeColor();
    };
    apply();
    root.dataset.hideCalories = prefs.hideCalories ? "true" : "false";
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [prefs.theme, prefs.hideCalories, hydrated]);
  return null;
}

/** The theme actually showing: an explicit choice, or the device setting until the user picks one. */
export function useEffectiveTheme(): "light" | "dark" {
  const { prefs } = useStore();
  const hydrated = useHydrated();
  if (!hydrated) return "light";
  if (prefs.theme === "light" || prefs.theme === "dark") return prefs.theme;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function ThemeToggle() {
  const theme = useEffectiveTheme();
  const next = theme === "dark" ? "light" : "dark";
  const Icon = theme === "dark" ? Moon : Sun;
  return (
    <button
      type="button"
      onClick={() => updatePrefs({ theme: next })}
      className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-muted hover:text-text"
      aria-label={`Switch to ${next} mode`}
      title={`Switch to ${next} mode`}
    >
      <Icon className="h-5 w-5" aria-hidden />
    </button>
  );
}
