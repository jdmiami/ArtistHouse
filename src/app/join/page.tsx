export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getResidents, getSettings, getUnits } from "@/lib/data";
import { checkInvite } from "@/lib/invite";
import { getApplicant } from "@/lib/session";
import { parseCommandments, residencyLabel } from "@/lib/commandments";
import { kindOf, kindsOnOffer, occupancy, priceRange } from "@/lib/housing";
import { todayISO } from "@/lib/game";
import { Wizard } from "./Wizard";

export default async function JoinPage({ searchParams }: { searchParams: Promise<{ t?: string; as?: string }> }) {
  const s = await getSettings();
  if (!s) redirect("/setup");
  const a = await getApplicant();
  if (a) redirect(a.status === "member" && a.active ? "/" : "/welcome");

  const { t, as } = await searchParams;
  const check = t ? await checkInvite(t) : null;
  const invite = check?.ok ? { token: t!, by: check.by } : null;
  const problem = check && !check.ok ? (check.reason === "invalid" ? "That invite link isn't valid." : `That invite link ${check.reason === "expired" ? "has expired" : "was cancelled"}.`) : null;

  const [units, people] = await Promise.all([getUnits(), getResidents()]);
  const occ = occupancy(units, people, todayISO());
  const kinds = kindsOnOffer(occ);
  const { list, closing } = parseCommandments(s.commandments);
  const type = as === "applicant" ? "applicant" : as === "resident" || invite ? "resident" : null;

  if (type === "applicant" && !s.applications_open) {
    return (
      <Shell house={s.house_name}>
        <div className="card space-y-4 p-6 text-center">
          <p className="text-5xl">🌱</p>
          <h2 className="text-2xl font-bold">Applications open soon</h2>
          <p className="text-muted">The house is setting everyone up in the app first. Check back in a little while — here&apos;s what we offer:</p>
          <Spots kinds={kinds} />
          <Link href="/join" className="btn w-full">Back</Link>
        </div>
      </Shell>
    );
  }

  if (type) {
    return (
      <Shell house={s.house_name}>
        {problem && <p role="alert" className="card mb-4 border-amber/40 p-3 text-sm text-amber">{problem} You can still continue — a host approves you either way.</p>}
        <Wizard
          type={type}
          houseName={s.house_name}
          welcome={s.welcome}
          invite={invite}
          commandments={list.map(({ n, title, emoji, points }) => ({ n, title, emoji, points }))}
          closing={closing}
          residency={residencyLabel(s)}
          spots={occ.map((o) => ({ id: o.unit.id, name: o.unit.name, price: o.unit.price_month, emoji: kindOf(o.unit.kind).emoji, taken: !!o.living.length }))}
          kinds={kinds}
        />
      </Shell>
    );
  }

  // The two doors.
  return (
    <Shell house={s.house_name}>
      {problem && <p role="alert" className="card mb-4 border-amber/40 p-3 text-sm text-amber">{problem}</p>}
      <div className="grid gap-3">
        <Link href="/join?as=resident" className="card card-hover block p-5">
          <p className="text-3xl">🏠</p>
          <h2 className="mt-2 text-xl font-bold">I live here</h2>
          <p className="mt-1 text-sm text-muted">Set up your character, agree to the commandments, pick a PIN. A host approves you — no email.</p>
          <p className="mt-3 text-sm font-bold text-lime">Set me up →</p>
        </Link>
        <Link href="/join?as=applicant" className={`card card-hover block p-5 ${s.applications_open ? "" : "opacity-80"}`}>
          <p className="text-3xl">🎨</p>
          <h2 className="mt-2 text-xl font-bold">Apply for a residency</h2>
          <p className="mt-1 text-sm text-muted">Monthly residencies for working artists: your art, your budget, a vibe check, then a call with a host.</p>
          <div className="mt-3"><Spots kinds={kinds} compact /></div>
          <p className={`mt-3 text-sm font-bold ${s.applications_open ? "text-pink" : "text-muted"}`}>{s.applications_open ? "Apply →" : "Opening soon"}</p>
        </Link>
      </div>
      <p className="mt-6 text-center text-sm text-muted">
        Already in the app? <Link href="/login" className="tap-link font-semibold text-lime">Sign in</Link>
      </p>
    </Shell>
  );
}

function Shell({ house, children }: { house: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <div className="mb-5 text-center">
        <p className="pixel text-[10px] uppercase tracking-widest text-pink">Make Artist House Great Again</p>
        <h1 className="mt-1 text-2xl font-bold">{house}</h1>
      </div>
      {children}
    </main>
  );
}

function Spots({ kinds, compact }: { kinds: ReturnType<typeof kindsOnOffer>; compact?: boolean }) {
  return (
    <ul className={`grid gap-1.5 text-left ${compact ? "text-xs" : "text-sm"}`}>
      {kinds.map((k) => (
        <li key={k.kind} className="flex items-center gap-2 rounded-xl border border-line px-3 py-2">
          <span>{k.emoji}</span>
          <span className="min-w-0 flex-1 truncate">{k.total > 1 ? `${k.total} × ` : ""}{k.label}</span>
          <span className={`shrink-0 text-xs ${k.open ? "text-lime" : "text-muted"}`}>
            {k.open ? `${k.open} open` : k.soon ? `from ${new Date(k.soon + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })}` : "waitlist"}
          </span>
          <span className="font-bold">{priceRange(k.prices)}</span>
          <span className="text-muted">/mo</span>
        </li>
      ))}
    </ul>
  );
}
