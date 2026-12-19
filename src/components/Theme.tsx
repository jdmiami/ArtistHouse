"use client";
import { useEffect, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { plugin } from "@/lib/native";

export type ThemePref = "system" | "light" | "dark";
const KEY = "ah-theme";
const BG = { light: "#f3ede1", dark: "#15120f" };

/** Runs before first paint (inlined in <head>) so there is never a flash of the wrong theme. */
export const THEME_BOOT = `try{var t=localStorage.getItem("${KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t;if(/ArtistHouseApp/.test(navigator.userAgent))document.documentElement.classList.add("native");if(matchMedia("(display-mode: standalone)").matches||navigator.standalone)document.documentElement.classList.add("pwa")}catch(e){}`
  // Android/Chromium offers "install" once, early on load: keep the event so the Install button can use it later.
  + `;addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__bip=e;dispatchEvent(new Event("ah-installable"))});`;

const effective = (p: ThemePref): "light" | "dark" =>
  p === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : p;

function apply(p: ThemePref) {
  const root = document.documentElement;
  if (p === "system") delete root.dataset.theme;
  else root.dataset.theme = p;
  const t = effective(p);
  // Browser chrome / Android task switcher colour.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", BG[t]));
  // Status bar text in the iOS/Android app: dark text on light, light text on dark.
  plugin<{ setStyle: (o: { style: string }) => Promise<void> }>("SystemBars")?.setStyle({ style: t === "light" ? "LIGHT" : "DARK" }).catch(() => {});
}

const read = (): ThemePref => {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
};

/** Keeps the status bar and theme-color in step with the phone when the theme follows the system. */
export function ThemeSync() {
  useEffect(() => {
    apply(read());
    const mq = window.matchMedia("(prefers-color-scheme: light)");
    const on = () => read() === "system" && apply("system");
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return null;
}

const OPTS = [
  { id: "system", label: "Auto", icon: Monitor },
  { id: "light", label: "Light", icon: Sun },
  { id: "dark", label: "Dark", icon: Moon },
] as const;

export function ThemePicker({ compact = false }: { compact?: boolean }) {
  const [pref, setPref] = useState<ThemePref | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setPref(read()), 0);
    return () => clearTimeout(t);
  }, []);
  const pick = (p: ThemePref) => {
    try {
      if (p === "system") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, p);
    } catch {}
    setPref(p);
    apply(p);
  };
  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-2xl border border-line bg-well p-1">
      {OPTS.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          role="radio"
          aria-checked={pref === id}
          onClick={() => pick(id)}
          className={`flex items-center justify-center gap-1.5 rounded-xl font-semibold transition ${compact ? "min-h-9 text-xs" : "min-h-11 text-sm"} ${pref === id ? "bg-lime text-ink" : "text-muted active:bg-text/5"}`}
        >
          <Icon size={compact ? 13 : 16} /> {label}
        </button>
      ))}
    </div>
  );
}
