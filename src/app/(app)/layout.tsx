import Link from "next/link";
import { requireMe } from "@/lib/session";
import { getHouse, getSettings, profileOf } from "@/lib/data";
import { HouseClock } from "@/components/HouseClock";
import { InstallSheet } from "@/components/Install";
import { Avatar } from "@/components/Avatar";
import { Nav, NavMobile, OracleSideButton } from "@/components/Nav";
import { XPBar } from "@/components/Bars";
import { Oracle } from "@/components/Oracle";
import { Realtime } from "@/components/Realtime";
import { MobileMenu } from "@/components/MobileMenu";
import { SignOut } from "@/components/SignOut";
import { Offline } from "@/components/Offline";
import { PullToRefresh } from "@/components/PullToRefresh";
import { LevelUp } from "@/components/LevelUp";
import { Tour } from "@/components/Tour";
import { PushKeeper } from "@/components/PushSettings";
import { BiometricOffer } from "@/components/Biometric";
import { NativeBridge } from "@/components/NativeBridge";
import { SnapQuest } from "@/components/SnapQuest";
import { WidgetSync } from "@/components/WidgetSync";
import { unreadHouseChat } from "@/lib/chat";
import { getMessenger, unreadPrivate } from "@/lib/messages";
import { getTimer } from "@/lib/timer";
import { WorkTimer } from "@/components/WorkTimer";
import { buildSearchIndex } from "@/lib/searchIndex";
import { ThemePicker } from "@/components/Theme";
import { AcceptSheet, AlarmPill } from "@/components/Commandments";
import { parseCommandments } from "@/lib/commandments";
import { getMyAlarms } from "@/lib/life";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const me = await requireMe();
  const [h, settings, houseUnread, privateUnread, timer, alarms] = await Promise.all([getHouse(), getSettings(), unreadHouseChat(me.id, me.chat_seen_at), getMessenger().then(unreadPrivate), getTimer(me.id), getMyAlarms(me.id)]);
  const chatUnread = houseUnread + privateUnread;
  const rulesVersion = settings?.commandments_version ?? 1;
  const mustAgree = (me.rules_version ?? 0) < rulesVersion;
  const commandments = mustAgree ? parseCommandments(settings?.commandments) : null;
  const { level, stats, badges } = profileOf(h, me);
  const searchIndex = buildSearchIndex(h, me.handle);
  return (
    <div className="app-shell mx-auto flex min-h-dvh max-w-7xl gap-6 pl-[max(.75rem,env(safe-area-inset-left))] pr-[max(.75rem,env(safe-area-inset-right))] pb-[calc(7rem+env(safe-area-inset-bottom))] short:pb-[calc(4.5rem+env(safe-area-inset-bottom))] pt-[max(.75rem,env(safe-area-inset-top))] sm:pl-[max(1.25rem,env(safe-area-inset-left))] sm:pr-[max(1.25rem,env(safe-area-inset-right))] md:pb-10 md:pt-4">
      <HouseClock tz={settings?.timezone} />
      {/* Solid strip under the iOS status bar when installed to the home screen. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[env(safe-area-inset-top)] bg-[var(--statusbar)] md:hidden" />
      <aside className="no-scrollbar sticky top-4 hidden h-[calc(100dvh-2rem)] w-60 shrink-0 flex-col gap-5 overflow-y-auto overscroll-contain md:flex short:top-2 short:h-[calc(100dvh-1rem)] short:gap-3">
        <Link href="/" className="block px-2">
          <p className="pixel text-[10px] uppercase leading-tight text-pink">Make Artist House<br />Great Again</p>
          <p className="marker mt-1 truncate text-2xl">{settings?.house_name}</p>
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
        <Nav chatUnread={chatUnread} />
        <OracleSideButton />
        <div className="mt-auto space-y-3">
          <ThemePicker compact />
          <SignOut />
          <p className="mt-3 flex gap-3 px-3 text-[11px] text-muted">
            <Link href="/support" className="tap-link hover:text-text">Support</Link>
            <Link href="/privacy" className="tap-link hover:text-text">Privacy</Link>
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="mb-4 flex items-center gap-3 md:hidden">
          <Link href={`/residents/${me.handle}`} className="relative shrink-0 active:scale-95" aria-label="My character">
            <Avatar r={me} size={44} ring />
            <span className="pixel absolute -bottom-1 -right-1 -rotate-6 rounded-[3px] border border-text bg-gold px-1 text-[9px] text-[#1c1712]">{level.level}</span>
          </Link>
          <Link href="/" className="min-w-0 flex-1">
            <p className="pixel truncate text-[9px] text-pink">Make Artist House Great Again</p>
            <p className="marker truncate text-[1.35rem] leading-tight">{settings?.house_name}</p>
          </Link>
          <MobileMenu handle={me.handle} />
        </header>
        <WorkTimer timer={timer} />
        <AlarmPill alarms={alarms} />
        <InstallSheet />
        {children}
      </div>
      <NavMobile chatUnread={chatUnread} />
      {commandments && <AcceptSheet list={commandments.list} closing={commandments.closing} version={rulesVersion} first={(me.rules_version ?? 0) === 0} />}
      <Oracle index={searchIndex} />
      <Realtime />
      <PullToRefresh />
      <Offline handle={me.handle} profile={`/residents/${me.handle}`} />
      <NativeBridge />
      <SnapQuest />
      <WidgetSync sig={`${stats.minutesThisWeek}:${h.quests.filter((q) => q.status !== "done").length}:${h.quests.length}`} />
      <BiometricOffer handle={me.handle} />
      <PushKeeper vapid={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ""} />
      <Tour handle={me.handle} houseName={settings?.house_name} welcome={settings?.welcome} hold={me.role === "admin" && !!settings?.setup_step} />
      <LevelUp
        handle={me.handle}
        level={level.level}
        title={level.title}
        badges={badges.filter((b) => b.earned).map(({ id, name, emoji, desc }) => ({ id, name, emoji, desc }))}
      />
    </div>
  );
}
