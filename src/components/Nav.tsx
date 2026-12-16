"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Swords, FolderKanban, Users, Clock, ScrollText } from "lucide-react";

const LINKS = [
  { href: "/", label: "Hub", icon: Home },
  { href: "/quests", label: "Quests", icon: Swords },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/exchange", label: "Exchange", icon: Clock },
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
              active(href) ? "bg-lime text-ink shadow-[0_0_24px_-6px_var(--lime)]" : "text-muted hover:bg-white/5 hover:text-text"
            }`}
          >
            <Icon size={18} /> {label}
          </Link>
        ))}
      </nav>
  );
}

export function NavMobile() {
  const active = useActive();
  return (
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-line bg-[#0b0a12ee] pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
        {LINKS.map(({ href, label, icon: Icon }) => (
          <Link key={href} href={href} className={`flex flex-col items-center gap-0.5 py-2 text-[10px] font-semibold ${active(href) ? "text-lime" : "text-muted"}`}>
            <Icon size={20} />
            {label}
          </Link>
        ))}
      </nav>
  );
}
