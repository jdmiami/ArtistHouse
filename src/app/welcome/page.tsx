export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";
import { getSettings } from "@/lib/data";
import { getApplicant } from "@/lib/session";
import { residencyLabel } from "@/lib/commandments";
import { DECLINED_DAYS, STAGES, type Application } from "@/lib/housing";
import { getMessenger, unreadPrivate } from "@/lib/messages";
import { Avatar } from "@/components/Avatar";
import { SignOut } from "@/components/SignOut";
import { Withdraw, WaitingPoll } from "./Waiting";

export default async function Welcome() {
  const [a, s] = await Promise.all([getApplicant(), getSettings()]);
  if (!a) redirect("/login");
  if (a.status === "member" && a.active) redirect("/");
  const app = (a.application ?? {}) as Application;
  const first = a.name.split(" ")[0];
  const applicant = app.type === "applicant";
  const stages = applicant ? STAGES : ([STAGES[0], { id: "review", label: "A host approves you", emoji: "👀" }, { id: "offer", label: "You're in", emoji: "🔑" }] as const);
  const at = Math.max(0, stages.findIndex((x) => x.id === (app.stage ?? "applied")));
  const call = app.call_at ? new Date(app.call_at) : null;
  const tz = s?.timezone ?? "UTC";
  const mail = await unreadPrivate(await getMessenger());
  const ask = (
    <Link href="/welcome/messages" className="btn w-full">
      <Mail size={16} /> Message a manager {mail > 0 && <span className="stamp text-pink">{mail} new</span>}
    </Link>
  );
  // Same name as someone else? The handle is always unique.
  const back = <p className="mt-4 text-xs text-muted">To come back later: Log in, then &ldquo;Already applied?&rdquo;. Your name there is <b>{a.handle}</b>, with the PIN you chose.</p>;

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center px-4 pb-10 pt-[max(1.5rem,env(safe-area-inset-top))]">
      <WaitingPoll />
      <div className="card tape relative p-6 pt-8 text-center">
        <div className="polaroid mx-auto w-36 -rotate-2"><Avatar r={a} size={280} fill /></div>
        {a.status === "declined" ? (
          <>
            <h1 className="riso mt-4 text-[2.1rem]">Not this time, {first}</h1>
            <p className="mt-2 text-muted">The hosts didn&apos;t approve this {applicant ? "application" : "account"}.</p>
            {a.decline_note && <p className="mt-3 whitespace-pre-line tile p-3 text-left text-sm">“{a.decline_note}”</p>}
            <div className="mt-5 grid gap-2">{ask}<Withdraw label="Clear it and start over" /></div>
            <p className="mt-4 text-xs text-muted">It deletes itself {DECLINED_DAYS} days after the decision.</p>
          </>
        ) : a.status === "member" ? (
          <>
            <h1 className="riso mt-4 text-[2.1rem]">Your account is paused</h1>
            <p className="mt-2 text-muted">A host paused it. Talk to them to switch it back on.</p>
            <div className="mt-5"><SignOut className="btn w-full" /></div>
          </>
        ) : (
          <>
            <p className="pixel mt-4 text-[10px] text-pink">{s?.house_name}</p>
            <h1 className="riso mt-1 text-[2.1rem]">You&apos;re in line, {first}</h1>
            <p className="mt-2 text-muted">
              {applicant ? "Your application is with the hosts." : "A host just needs to approve you."} This screen opens the house by itself the moment they do.
            </p>
            <ol className="mt-5 space-y-2 text-left">
              {stages.map((x, k) => (
                <li key={x.id} className={`tile flex items-center gap-3 p-3 text-sm ${k < at ? "text-muted" : k === at ? "on font-semibold" : "text-muted"}`}>
                  <span className="text-xl">{k < at ? "✅" : x.emoji}</span>
                  <span className="flex-1">{x.label}</span>
                  {k === at && <span className="stamp text-lime">Now</span>}
                </li>
              ))}
            </ol>
            {call && (
              <p className="tile mt-4 p-3 text-sm">
                📞 Vibe check call: <b>{call.toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz })}</b>
              </p>
            )}
            <p className="mt-4 text-xs text-muted">Residency nights: {s ? residencyLabel(s) : "Wednesdays"} · <Link href="/support" className="tap-link">Questions?</Link></p>
            {back}
            <div className="mt-6 grid gap-2">
              {ask}
              <SignOut className="btn w-full" />
              <Withdraw label={applicant ? "Withdraw my application" : "Cancel and start over"} quiet />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
