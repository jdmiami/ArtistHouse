"use client";
import { useState } from "react";
import Link from "next/link";
import { Menu, UserRound, FolderKanban, ScrollText, Download, Sparkles, ShieldCheck, LifeBuoy, Trash2, Gift, Map, ScanLine, QrCode, Users, Smartphone, Palette, BedDouble, DoorOpen, Car, Info, Wallet, Mail } from "lucide-react";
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
  const row = "flex min-h-11 items-center gap-2.5 text-[15px] font-semibold active:text-lime";
  const groups: { title: string; items: { href: string; label: string; icon: typeof Menu }[] }[] = [
    {
      title: "House life",
      items: [
        { href: "/how", label: "Commandments", icon: ScrollText },
        { href: "/residency", label: "Residency night", icon: Palette },
        { href: "/guests", label: "Guest book", icon: DoorOpen },
        { href: "/parking", label: "Parking", icon: Car },
      ],
    },
    {
      title: "Work & build",
      items: [
        { href: "/projects", label: "Projects", icon: FolderKanban },
        { href: "/perks", label: "Perks", icon: Gift },
        { href: "/scan", label: "Scan a room", icon: ScanLine },
        { href: "/rooms", label: "Room tags", icon: QrCode },
      ],
    },
    {
      title: "People & home",
      items: [
        { href: `/residents/${handle}`, label: "My character", icon: UserRound },
        { href: "/residents", label: "Residents", icon: Users },
        { href: "/housing", label: "Housing", icon: BedDouble },
        { href: "/rent", label: "Rent & deposit", icon: Wallet },
        { href: "/messages", label: "Messages", icon: Mail },
      ],
    },
  ];
  return (
    <>
      <button onClick={() => setOpen(true)} className="tile grid h-11 w-11 place-items-center active:translate-y-px" aria-label="Menu">
        <Menu size={20} />
      </button>
      <Modal open={open} onClose={close} title="Menu">
        <nav className="space-y-4">
          {groups.map((g) => (
            <section key={g.title}>
              <h3 className="pixel border-b-[1.5px] border-text/80 pb-1 text-[10.5px]">{g.title}</h3>
              <div className="mt-1 grid grid-cols-2 gap-x-4">
                {g.items.map(({ href, label, icon: Icon }) => (
                  <Link key={href} href={href} onClick={close} className={row}><Icon size={18} className="shrink-0 text-muted" /> {label}</Link>
                ))}
              </div>
            </section>
          ))}
          <section>
            <h3 className="pixel border-b-[1.5px] border-text/80 pb-1 text-[10.5px]">The app</h3>
            <div className="mt-1 grid grid-cols-2 gap-x-4">
              <button onClick={() => { close(); openOracle(); }} className={`${row} text-left text-pink`}><Sparkles size={18} className="shrink-0" /> Ask the Oracle</button>
              <button onClick={() => { close(); openTour(); }} className={`${row} text-left`}><Map size={18} className="shrink-0 text-muted" /> Show the tour</button>
              <Link href="/how#app" onClick={close} className={row}><Info size={18} className="shrink-0 text-muted" /> How it works</Link>
              <button onClick={() => { close(); openInstall(); }} className={`${row} install-only text-left`}><Smartphone size={18} className="shrink-0 text-muted" /> Install the app</button>
              <a href="/api/export" className={row}><Download size={18} className="shrink-0 text-muted" /> Export hours</a>
              <Link href="/support" onClick={close} className={row}><LifeBuoy size={18} className="shrink-0 text-muted" /> Help</Link>
              <Link href="/privacy" onClick={close} className={row}><ShieldCheck size={18} className="shrink-0 text-muted" /> Privacy</Link>
            </div>
          </section>
        </nav>
        <div className="mt-4">
          <p className="label">Appearance</p>
          <ThemePicker />
        </div>
        <div className="tear mt-5 flex items-center justify-between gap-3 pt-2">
          <SignOut className={`${row} text-red`} size={18} />
          <Link href={`/residents/${handle}#delete`} onClick={close} className="flex min-h-11 items-center gap-2 text-[13px] text-muted"><Trash2 size={15} /> Delete my account</Link>
        </div>
        {!isNativeApp() && <p className="mt-4 text-center text-[11px] text-muted">Tip: add this app to your home screen from the browser&apos;s share menu.</p>}
      </Modal>
    </>
  );
}
