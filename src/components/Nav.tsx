"use client";
import Link, { useLinkStatus } from "next/link";
import { usePathname } from "next/navigation";
import { useRef } from "react";
import { haptic } from "@/lib/native";
import { Home, Swords, FolderKanban, Users, Clock, ScrollText, Sparkles, Gift, MessageCircle, BedDouble, Palette, Wallet } from "lucide-react";

const LINKS = [
  { href: "/", label: "Hub", icon: Home },
  { href: "/quests", label: "Quests", icon: Swords },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/exchange", label: "Exchange", icon: Clock },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/perks", label: "Perks", icon: Gift },
  { href: "/residents", label: "Residents", icon: Users },
  { href: "/residency", label: "Residency", icon: Palette },
  { href: "/housing", label: "Housing", icon: BedDouble },
  { href: "/rent", label: "Rent", icon: Wallet },
  { href: "/how", label: "Commandments", icon: ScrollText },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
}

/** Tab order → slide direction, like a native tab bar. Off a tab page (a quest, a profile) the page just fades in. */
const ORDER = ["/", "/quests", "/projects", "/exchange", "/chat", "/perks", "/residents", "/residency", "/housing", "/rent", "/how"];
const orderOf = (path: string) => (path === "/" ? 0 : ORDER.findIndex((h, i) => i > 0 && (path === h || path.startsWith(h + "/"))));
function useSlide() {
  const path = usePathname();
  const from = path === "/" || ORDER.includes(path) ? orderOf(path) : -1;
  return (href: string) => {
    const to = orderOf(href);
    if (from < 0 || to < 0 || to === from) return undefined;
    return [to > from ? "tab-forward" : "tab-back"];
  };
}

/** Instant feedback while a tab loads: the icon pulses and a thin bar runs under it. */
function Pending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className={`nav-pending ${pending ? "is-pending" : ""}`} />;
}

const Unread = ({ n, className = "" }: { n: number; className?: string }) =>
  n > 0 ? (
    <span className={`grid min-w-5 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold leading-5 text-ink ${className}`} aria-label={`${n} unread`}>
      {n > 99 ? "99+" : n}
    </span>
  ) : null;

export function Nav({ chatUnread = 0 }: { chatUnread?: number }) {
  const active = useActive();
  const slide = useSlide();
  return (
      <nav className="hidden flex-col gap-1 md:flex">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch
            transitionTypes={slide(href)}
            className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
              active(href) ? "bg-lime text-ink shadow-[0_0_24px_-6px_var(--lime)]" : "text-muted hover:bg-text/5 hover:text-text"
            }`}
          >
            <Icon size={18} /> <span className="flex-1">{label}</span>
            {href === "/chat" && <Unread n={chatUnread} />}
            <Pending />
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
  { href: "/chat", label: "Chat", icon: MessageCircle },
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
      className="mx-auto -mt-7 grid h-16 w-16 touch-manipulation short:-mt-3 short:h-11 short:w-11 short:border-2 select-none place-items-center rounded-full border-4 border-ink bg-pink text-ink shadow-[0_0_28px_-2px_var(--pink)] transition [-webkit-touch-callout:none] active:scale-90"
    >
      <Sparkles size={26} />
    </button>
  );
}

export function NavMobile({ chatUnread = 0 }: { chatUnread?: number }) {
  const active = useActive();
  const slide = useSlide();
  return (
    <nav
      aria-label="Main"
      style={{ viewTransitionName: "dock" }}
      className="kb-hide fixed bottom-[max(.6rem,env(safe-area-inset-bottom))] left-[max(.75rem,env(safe-area-inset-left))] right-[max(.75rem,env(safe-area-inset-right))] z-40 mx-auto grid max-w-lg grid-cols-5 items-end rounded-[22px] short:bottom-[max(.4rem,env(safe-area-inset-bottom))] short:max-w-sm short:py-0.5 border border-line bg-dock px-1 py-1.5 shadow-[0_12px_40px_-8px_#000] backdrop-blur-xl md:hidden"
    >
      {DOCK.map((item) =>
        item ? (
          <Link
            key={item.href}
            href={item.href}
            prefetch
            transitionTypes={slide(item.href)}
            onClick={() => haptic()}
            aria-current={active(item.href) || (item.also && active(item.also)) ? "page" : undefined}
            className="group relative flex flex-col items-center gap-0.5 rounded-2xl py-1.5 text-[10px] font-semibold short:py-1 text-muted transition active:scale-95 aria-[current=page]:text-lime"
          >
            <span className="relative grid h-7 w-12 place-items-center rounded-full transition group-aria-[current=page]:bg-lime/15">
              <item.icon size={20} />
              {item.href === "/chat" && <Unread n={chatUnread} className="absolute -right-0.5 -top-1.5" />}
            </span>
            <span className="short:sr-only">{item.label}</span>
            <Pending />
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
  const slide = useSlide();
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
          prefetch
          transitionTypes={slide(href)}
          className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold transition ${active(href) ? "bg-lime text-ink" : "text-muted active:bg-text/5"}`}
        >
          <Icon size={16} /> {label}
        </Link>
      ))}
    </div>
  );
}
