"use client";

import { useEffect } from "react";

import { STORAGE_KEY, updatePrefs, useHydrated, useStore, type Theme } from "@/lib/store";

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

/**
 * Change the theme from Settings. Safari on iOS 26 takes its top-bar colour
 * from the page when it loads and ignores theme-color changes after that, so
 * reload once the choice is saved (it is stored synchronously).
 */
export function chooseTheme(theme: Theme) {
  updatePrefs({ theme });
  window.location.reload();
}
