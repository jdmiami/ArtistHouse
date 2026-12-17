/** Thin bridge to the Capacitor shell (iOS/Android app). Everything falls back to the web when not in the app. */
type PluginFn = (o?: unknown, cb?: unknown) => Promise<unknown>;
type Cap = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, Record<string, PluginFn>> };
const cap = (): Cap | undefined => (typeof window === "undefined" ? undefined : (window as unknown as { Capacitor?: Cap }).Capacitor);

export const isNativeApp = () =>
  !!cap()?.isNativePlatform?.() || (typeof navigator !== "undefined" && navigator.userAgent.includes("ArtistHouseApp"));

const STYLE = { light: "LIGHT", medium: "MEDIUM", heavy: "HEAVY" } as const;

/** A tiny tap you can feel. Uses the Taptic Engine / Android haptics in the app (navigator.vibrate doesn't exist on iPhone). */
export function haptic(kind: keyof typeof STYLE | "success" = "light") {
  const h = cap()?.Plugins?.Haptics;
  if (h && isNativeApp()) {
    const p = kind === "success" ? h.notification?.({ type: "SUCCESS" }) : h.impact?.({ style: STYLE[kind] });
    p?.catch(() => {});
    return;
  }
  if (typeof navigator === "undefined") return;
  navigator.vibrate?.(kind === "success" ? [18, 40, 30] : kind === "heavy" ? 14 : kind === "medium" ? 10 : 6);
}

/** A Capacitor plugin by name, only inside the app and only if the installed app build includes it. */
export function plugin<T = Record<string, PluginFn>>(name: string): T | undefined {
  if (!isNativeApp()) return undefined;
  return cap()?.Plugins?.[name] as T | undefined;
}

export const platform = () => cap()?.getPlatform?.() ?? "web";
