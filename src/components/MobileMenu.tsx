"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, UserRound, FolderKanban, ScrollText, Download, Sparkles, ChevronRight, ShieldCheck, LifeBuoy, Trash2, Gift, Map, ScanLine, QrCode, Users, Smartphone, Palette, BedDouble, DoorOpen, Car, Info, Wallet } from "lucide-react";
import { isNativeApp } from "@/lib/native";
import { SignOut } from "./SignOut";
import { Modal } from "./NewQuest";
import { openOracle } from "./Nav";
import { openTour } from "./Tour";
import { ThemePicker } from "./Theme";
import { openInstall } from "./Install";

/** Everything that doesn't fit in the dock, one tap from the header. */
export function MobileMenu({ handle }: { handle: string }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const row = "flex items-center gap-3 rounded-2xl px-3 py-3.5 text-[15px] font-semibold active:bg-text/5";
  const items = [
    { href: `/residents/${handle}`, label: "My character", icon: UserRound },
    { href: "/residents", label: "Residents (crew)", icon: Users },
    { href: "/how", label: "The commandments", icon: ScrollText },
    { href: "/residency", label: "Residency night & my art goal", icon: Palette },
    { href: "/housing", label: "Housing & applications", icon: BedDouble },
    { href: "/rent", label: "Rent & deposit", icon: Wallet },
    { href: "/guests", label: "Guest book", icon: DoorOpen },
    { href: "/parking", label: "Parking board", icon: Car },
    { href: "/perks", label: "Perks & house upgrades", icon: Gift },
    { href: "/projects", label: "Projects", icon: FolderKanban },
    { href: "/scan", label: "Scan a room tag", icon: ScanLine },
    { href: "/rooms", label: "Room tags (QR / NFC)", icon: QrCode },
    { href: "/how#app", label: "How the app works", icon: Info },
    { href: "/support", label: "Help & support", icon: LifeBuoy },
    { href: "/privacy", label: "Privacy policy", icon: ShieldCheck },
  ];
  return (
    <>
      <button onClick={() => setOpen(true)} className="grid h-11 w-11 place-items-center rounded-xl border border-line bg-text/5 active:scale-95" aria-label="Menu">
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
          <button onClick={() => { close(); openTour(); }} className={`${row} w-full`}>
            <Map size={20} className="text-muted" /> <span className="flex-1 text-left">Show the tour</span>
          </button>
          <button onClick={() => { close(); openInstall(); }} className={`${row} install-only w-full`}>
            <Smartphone size={20} className="text-lime" /> <span className="flex-1 text-left">Install the app</span>
          </button>
          <a href="/api/export" className={row}>
            <Download size={20} className="text-muted" /> <span className="flex-1">Export all hours (CSV)</span>
          </a>
          <SignOut className={`${row} w-full text-red`} size={20} />
          <Link href={`/residents/${handle}#delete`} onClick={close} className={`${row} text-[13px] font-medium text-muted`}>
            <Trash2 size={16} /> <span className="flex-1">Delete my account</span>
          </Link>
        </nav>
        <div className="mt-4">
          <p className="label">Appearance</p>
          <ThemePicker />
        </div>
        {!isNativeApp() && <p className="mt-4 text-center text-[11px] text-muted">Tip: add this app to your home screen from the browser&apos;s share menu.</p>}
      </Modal>
    </>
  );
}
