"use client";
import { haptic } from "@/lib/native";
// Tiny dependency-free confetti burst.
export function burst(n = 70) {
  haptic("success"); // a little thunk you can feel
  if (typeof document === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors = ["#c6cd58", "#ee86b7", "#62c3bb", "#f2b84a", "#a892ea"];
  const root = document.createElement("div");
  root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:100;overflow:hidden";
  for (let i = 0; i < n; i++) {
    const p = document.createElement("i");
    const size = 6 + Math.random() * 8;
    p.style.cssText = `position:absolute;left:${50 + (Math.random() - 0.5) * 30}%;top:-20px;width:${size}px;height:${size * 0.6}px;background:${colors[i % colors.length]};border-radius:2px;--dx:${(Math.random() - 0.5) * 600}px;--rot:${Math.random() * 1080}deg;animation:confetti ${1.4 + Math.random() * 1.2}s cubic-bezier(.2,.6,.4,1) ${Math.random() * 0.2}s forwards`;
    root.appendChild(p);
  }
  document.body.appendChild(root);
  setTimeout(() => root.remove(), 3000);
}
