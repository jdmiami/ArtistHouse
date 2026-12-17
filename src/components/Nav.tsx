"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { haptic } from "@/lib/native";
import { Home, Swords, FolderKanban, Users, Clock, ScrollText, Sparkles, Gift } from "lucide-react";

const LINKS = [
  { href: "/", label: "Hub", icon: Home },
  { href: "/quests", label: "Quests", icon: Swords },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/exchange", label: "Exchange", icon: Clock },
  { href: "/perks", label: "Perks", icon: Gift },
  { href: "/residents", label: "Residents", icon: Users },
  { href: "/how", label: "Rules", icon: ScrollText },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
}

export function Nav() {
  const active = useActive();
  return (
      <nav className="hidden flex-col gap-1 md:flex">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              active(href) ? "bg-lime text-ink shadow-[0_0_24px_-6px_var(--lime)]" : "text-muted hover:bg-text/5 hover:text-text"
            }`}
          >
            <Icon size={18} /> {label}
          </Link>
        ))}
      </nav>
  );
}

const DOCK = [
  { href: "/", label: "Hub", icon: Home },
  { href: "/quests", label: "Quests", icon: Swords, also: "/projects" },
  null, // the Oracle sits in the thumb's sweet spot
  { href: "/exchange", label: "Hours", icon: Clock },
  { href: "/residents", label: "Crew", icon: Users },
];

export function openOracle(opts?: { voice?: boolean }) {
  window.dispatchEvent(new CustomEvent("open-oracle", { detail: opts ?? {} }));
}

/** Tap: open the Oracle. Hold: open it already listening. */
function OracleDockButton() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      onPointerDown={() => {
        held.current = false;
        cancel();
        timer.current = setTimeout(() => {
          held.current = true;
          haptic("heavy");
          openOracle({ voice: true });
        }, 450);
      }}
      onPointerUp={cancel}
      onPointerLeave={cancel}
      onPointerCancel={cancel}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (held.current) return;
        openOracle();
      }}
      aria-label="Ask the House Oracle (hold to talk)"
      data-oracle-dock
      className="mx-auto -mt-7 grid h-16 w-16 touch-manipulation select-none place-items-center rounded-full border-4 border-ink bg-pink text-ink shadow-[0_0_28px_-2px_var(--pink)] transition [-webkit-touch-callout:none] active:scale-90"
    >
      <Sparkles size={26} />
    </button>
  );
}

export function NavMobile() {
  const active = useActive();
  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: "dock" }}
      className="fixed inset-x-3 bottom-[max(.6rem,env(safe-area-inset-bottom))] z-40 grid grid-cols-5 items-end rounded-[22px] border border-line bg-dock px-1 py-1.5 shadow-[0_12px_40px_-8px_#000] backdrop-blur-xl md:hidden"
    >
      {DOCK.map((item) =>
        item ? (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active(item.href) || (item.also && active(item.also)) ? "page" : undefined}
            className="group flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-semibold text-muted transition active:scale-95 aria-[current=page]:text-lime"
          >
            <span className="grid h-7 w-12 place-items-center rounded-full transition group-aria-[current=page]:bg-lime/15">
              <item.icon size={20} />
            </span>
            {item.label}
          </Link>
        ) : (
          <OracleDockButton key="oracle" />
        ),
      )}
    </nav>
  );
}

/** Quests | Projects switch: projects live one tap from the quest board on phones. */
export function BoardSwitch() {
  const active = useActive();
  const tabs = [
    { href: "/quests", label: "Quests", icon: Swords },
    { href: "/projects", label: "Projects", icon: FolderKanban },
  ];
  return (
    <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl border border-line bg-well p-1 md:hidden">
      {tabs.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${active(href) ? "bg-lime text-ink" : "text-muted active:bg-text/5"}`}
        >
          <Icon size={16} /> {label}
        </Link>
      ))}
    </div>
  );
}
