import Link from "next/link";
import { requireMe } from "@/lib/session";
import { getHouse } from "@/lib/data";
import { fmtHours, timeAgo } from "@/lib/game";
import { can } from "@/lib/roles";
import { rankPerks, upgradeDues } from "@/lib/perks";
import { Avatar } from "@/components/Avatar";
import { XPBar } from "@/components/Bars";
import { DecidePerk, DeletePerkButton, ProposePerkButton, VoteButton } from "@/components/Perks";

export const metadata = { title: "Perks & amenities" };

const STATUS = { voting: "🗳️ Voting", bought: "🎉 Bought", installed: "🥳 Installed", declined: "Declined" } as const;

export default async function PerksPage() {
  const me = await requireMe();
  const h = await getHouse();
  const owner = can(me, "perks");
  const votes = (id: string) => h.votes.filter((v) => v.perk_id === id);
  const voting = rankPerks(h.perks.filter((p) => p.status === "voting"), h.votes);
  const upgrades = h.perks.filter((p) => p.status === "bought");
  const past = h.perks.filter((p) => p.status === "installed" || p.status === "declined");
  const who = (id: string | null) => h.residents.find((r) => r.id === id);
  const ownerNames = h.active.filter((r) => r.titles.includes("owner")).map((r) => r.name.split(" ")[0]);

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold md:text-3xl">Perks & amenities</h1>
          <p className="text-sm text-muted">
            {ownerNames.length ? `${ownerNames.join(" & ")} offer${ownerNames.length > 1 ? "" : "s"}` : "The owner offers"} upgrades for the house — you vote. Sorted by votes, then newest. Nothing else.
          </p>
        </div>
        <ProposePerkButton isOwner={owner} />
      </div>

      {upgrades.length > 0 && (
        <section id="upgrades" className="scroll-mt-4 space-y-3">
          <h2 className="pixel text-sm text-amber">🏗️ Bought — free work to set up</h2>
          {upgrades.map((p) => {
            const dues = upgradeDues(p, h);
            const mine = dues.find((d) => d.r.id === me.id);
            const proj = h.projects.find((x) => x.id === p.project_id);
            const done = dues.filter((d) => d.done).length;
            return (
              <article key={p.id} className="card border-amber/40 p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="text-3xl">{p.emoji}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold">{p.title}</h3>
                    <p className="text-xs text-muted">{p.free_hours_each ? `${p.free_hours_each}h free work from each resident · ${done}/${dues.length} done` : "Setup by volunteers"}</p>
                  </div>
                  {proj && <Link href={`/projects/${proj.id}`} className="btn btn-sm shrink-0">Project →</Link>}
                </div>
                {mine && p.free_hours_each > 0 && (
                  <div className="mt-3 rounded-xl bg-amber/10 p-3">
                    <div className="mb-1 flex justify-between text-xs"><span className="font-semibold">You</span><span>{fmtHours(mine.given)} / {p.free_hours_each}h{mine.done ? " ✓ thank you!" : ""}</span></div>
                    <XPBar progress={mine.goal ? mine.given / mine.goal : 0} height={6} color={mine.done ? "var(--lime)" : "var(--amber)"} />
                  </div>
                )}
                {owner && <DecidePerk id={p.id} status={p.status} residents={h.active} defaultHours={p.free_hours_each} />}
              </article>
            );
          })}
        </section>
      )}

      <section className="space-y-3">
        <h2 className="pixel text-sm">🗳️ Up for a vote · {voting.length}</h2>
        {voting.map((p) => {
          const v = votes(p.id);
          const by = who(p.created_by);
          return (
            <article key={p.id} className="card p-4 sm:p-5">
              <div className="flex items-start gap-3">
                <VoteButton id={p.id} voted={v.some((x) => x.resident_id === me.id)} count={v.length} open />
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold"><span className="mr-1.5">{p.emoji}</span>{p.title}</h3>
                  {p.description && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{p.description}</p>}
                  <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    {p.est_cost != null && <span className="chip">~${p.est_cost.toLocaleString("en-US")}</span>}
                    <span>{by ? `${by.titles.includes("owner") ? "offered" : "suggested"} by ${by.name.split(" ")[0]}` : ""} · {timeAgo(p.created_at)}</span>
                  </p>
                  {v.length > 0 && (
                    <div className="mt-2 flex -space-x-1.5" aria-label={`Voted: ${v.map((x) => who(x.resident_id)?.name).join(", ")}`}>
                      {v.slice(0, 10).map((x) => { const r = who(x.resident_id); return r ? <Avatar key={x.resident_id} r={r} size={22} /> : null; })}
                    </div>
                  )}
                </div>
                {(owner || p.created_by === me.id) && <DeletePerkButton id={p.id} />}
              </div>
              {owner && <DecidePerk id={p.id} status={p.status} residents={h.active} defaultHours={2} />}
            </article>
          );
        })}
        {!voting.length && <p className="card p-5 text-sm text-muted">Nothing on the ballot. {owner ? "Offer the house something nice ✨" : "Suggest something the house would love."}</p>}
      </section>

      {past.length > 0 && (
        <section className="space-y-2">
          <h2 className="pixel text-sm text-muted">History</h2>
          <ul className="card divide-y divide-line">
            {past.map((p) => (
              <li key={p.id} className="flex items-center gap-3 p-3 text-sm">
                <span className="text-xl">{p.emoji}</span>
                <span className="min-w-0 flex-1 truncate">{p.title}</span>
                <span className={`chip ${p.status === "installed" ? "text-lime" : "text-muted"}`}>{STATUS[p.status]}</span>
                {owner && p.status === "declined" && <DecidePerk id={p.id} status={p.status} residents={h.active} defaultHours={2} bare />}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
