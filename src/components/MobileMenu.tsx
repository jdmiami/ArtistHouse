"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, UserRound, FolderKanban, ScrollText, Download, LogOut, Sparkles, ChevronRight } from "lucide-react";
import { logout } from "@/app/actions";
import { Modal } from "./NewQuest";
import { openOracle } from "./Nav";

/** Everything that doesn't fit in the dock, one tap from the header. */
export function MobileMenu({ handle }: { handle: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const row = "flex items-center gap-3 rounded-2xl px-3 py-3.5 text-[15px] font-semibold active:bg-white/5";
  const items = [
    { href: `/residents/${handle}`, label: "My character", icon: UserRound },
    { href: "/projects", label: "Projects", icon: FolderKanban },
    { href: "/how", label: "House rules & manifesto", icon: ScrollText },
  ];
  return (
    <>
      <button onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-white/5 active:scale-95" aria-label="Menu">
        <Menu size={20} />
      </button>
      <Modal open={open} onClose={close} title="Menu">
        <nav className="-mx-2 space-y-0.5">
          {items.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} onClick={close} className={row}>
              <Icon size={20} className="text-muted" /> <span className="flex-1">{label}</span> <ChevronRight size={16} className="text-muted" />
            </Link>
          ))}
          <button onClick={() => { close(); openOracle(); }} className={`${row} w-full text-pink`}>
            <Sparkles size={20} /> <span className="flex-1 text-left">Ask the Oracle</span>
          </button>
          <a href="/api/export" className={row}>
            <Download size={20} className="text-muted" /> <span className="flex-1">Export all hours (CSV)</span>
          </a>
          <form action={logout}>
            <button className={`${row} w-full text-red`}>
              <LogOut size={20} /> <span className="flex-1 text-left">Sign out</span>
            </button>
          </form>
        </nav>
        <p className="mt-4 text-center text-[11px] text-muted">Tip: add this app to your home screen from the browser&apos;s share menu.</p>
      </Modal>
    </>
  );
}
