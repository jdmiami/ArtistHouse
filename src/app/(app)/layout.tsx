import Link from "next/link";
import { LogOut } from "lucide-react";
import { requireMe } from "@/lib/session";
import { getHouse, getSettings, profileOf } from "@/lib/data";
import { logout } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { Nav, NavMobile } from "@/components/Nav";
import { XPBar } from "@/components/Bars";
import { Oracle } from "@/components/Oracle";
import { Realtime } from "@/components/Realtime";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const [h, settings] = await Promise.all([getHouse(), getSettings()]);
  const { level, stats } = profileOf(h, me);
  return (
    <div className="mx-auto flex min-h-dvh max-w-7xl gap-6 px-3 pb-28 pt-4 sm:px-5 md:pb-10">
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-60 shrink-0 flex-col gap-5 md:flex">
        <Link href="/" className="block px-2">
          <p className="pixel text-[10px] uppercase leading-tight text-pink">Make Artist House<br />Great Again</p>
          <p className="mt-1 truncate text-lg font-bold">{settings?.house_name}</p>
        </Link>
        <Link href={`/residents/${me.handle}`} className="card card-hover flex items-center gap-3 p-3">
          <Avatar r={me} size={44} ring />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold">{me.name}</p>
            <p className="pixel text-[10px] text-lime">LV {level.level} · {level.title}</p>
            <div className="mt-1.5"><XPBar progress={level.progress} height={6} /></div>
            <p className="mt-1 text-[10px] text-muted">{stats.xp} XP · {level.toNext} to next</p>
          </div>
        </Link>
        <Nav />
        <form action={logout} className="mt-auto">
          <button className="btn btn-ghost btn-sm w-full justify-start text-muted"><LogOut size={14} /> Sign out</button>
        </form>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="mb-4 flex items-center justify-between gap-3 md:hidden">
          <div>
            <p className="pixel text-[9px] uppercase text-pink">Make Artist House Great Again</p>
            <p className="font-bold">{settings?.house_name}</p>
          </div>
          <Link href={`/residents/${me.handle}`} className="flex items-center gap-2">
            <span className="pixel text-[10px] text-lime">LV{level.level}</span>
            <Avatar r={me} size={36} ring />
          </Link>
        </header>
        <NavMobile />
        {children}
      </div>
      <Oracle />
      <Realtime />
    </div>
  );
}
