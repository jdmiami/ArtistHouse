"use client";
import { useEffect } from "react";

/**
 * Keeps the app usable with the on-screen keyboard, on every browser:
 *
 * - Chrome / Edge / Samsung on Android shrink the page itself (viewport `interactive-widget=resizes-content`).
 * - iOS Safari, iOS home-screen apps and Firefox only shrink the *visual* viewport; fixed bars stay behind the keyboard.
 *
 * So this measures the visual viewport and publishes CSS variables the layout uses:
 *   --vvh     visible height (what's above the keyboard)
 *   --vv-top  how far iOS has panned the page up
 *   --kb      keyboard height still overlapping the layout (0 where the browser already resized the page)
 * and toggles `html.kb-open` while typing, which hides the dock and pins composers right above the keyboard.
 * Keyboards differ in height (emoji/suggestion rows, third-party keyboards, iPad floating), so nothing is hard-coded.
 */
const EDITABLE_INPUT = /^(text|search|email|tel|url|password|number|date|datetime-local|month|time|week)$/;

function isEditable(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  if (el.isContentEditable || el instanceof HTMLTextAreaElement) return !(el as HTMLTextAreaElement).readOnly;
  if (el instanceof HTMLInputElement) return EDITABLE_INPUT.test(el.type || "text") && !el.readOnly && !el.disabled;
  return false;
}

export function Keyboard() {
  useEffect(() => {
    const root = document.documentElement;
    const vv = window.visualViewport;
    let base = window.innerHeight; // tallest layout height seen at this width = no keyboard
    let baseW = window.innerWidth;
    let frame = 0;
    let lastFocusScroll = 0;

    const measure = () => {
      frame = 0;
      if (window.innerWidth !== baseW) {
        // Rotation or split view: start over for the new shape.
        baseW = window.innerWidth;
        base = window.innerHeight;
      }
      if (!isEditable(document.activeElement)) base = Math.max(base, window.innerHeight);
      const h = vv ? vv.height : window.innerHeight;
      const top = vv ? Math.max(0, vv.offsetTop) : 0;
      const kb = Math.max(0, Math.round(window.innerHeight - h - top));
      const shrunk = base - window.innerHeight; // Android resizes-content
      const open = isEditable(document.activeElement) && (kb > 80 || shrunk > 120);
      root.style.setProperty("--vvh", `${Math.round(h)}px`);
      root.style.setProperty("--vv-top", `${Math.round(top)}px`);
      root.style.setProperty("--kb", `${kb}px`);
      root.classList.toggle("kb-open", open);
      if (open) keepFocusedVisible(h, top);
    };

    // Browsers usually scroll the field into view, but not inside our own scrolling sheets, nor after the
    // suggestion bar grows. Only nudge if the field is actually hidden, and not more than ~3 times a second.
    const keepFocusedVisible = (h: number, top: number) => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || Date.now() - lastFocusScroll < 350) return;
      const r = el.getBoundingClientRect();
      const visibleTop = top + 8;
      const visibleBottom = top + h - 12 - (document.querySelector<HTMLElement>("[data-kb-composer]")?.offsetHeight ?? 0);
      const inComposer = !!el.closest("[data-kb-composer]");
      if (!inComposer && (r.bottom > visibleBottom || r.top < visibleTop)) {
        lastFocusScroll = Date.now();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    // Focus changes fire before the keyboard animates; measure again once it has settled.
    const onFocus = () => {
      schedule();
      setTimeout(schedule, 120);
      setTimeout(schedule, 400);
    };

    measure();
    vv?.addEventListener("resize", schedule);
    vv?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("orientationchange", onFocus);
    document.addEventListener("focusin", onFocus);
    document.addEventListener("focusout", onFocus);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      vv?.removeEventListener("resize", schedule);
      vv?.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", onFocus);
      document.removeEventListener("focusin", onFocus);
      document.removeEventListener("focusout", onFocus);
    };
  }, []);
  return null;
}
