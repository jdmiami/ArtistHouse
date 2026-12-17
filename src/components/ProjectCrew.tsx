"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { UserPlus } from "lucide-react";
import { setProjectMember } from "@/app/actions";
import { PROJECT_ROLES } from "@/lib/roles";
import { haptic } from "@/lib/native";
import type { Resident } from "@/lib/game";
import { Avatar } from "./Avatar";

type Person = Pick<Resident, "id" | "name" | "handle" | "avatar_style" | "avatar_seed" | "avatar_bg">;
type Row = { r: Person; role: "lead" | "maintainer" | "crew" };

/** Lead, maintainers and crew. Runners manage the roster; anyone can join as crew or leave. */
export function ProjectCrew({ projectId, rows, everyone, meId, runs }: { projectId: string; rows: Row[]; everyone: Person[]; meId: string; runs: boolean }) {
  const [busy, start] = useTransition();
  const [err, setErr] = useState<string>();
  const [adding, setAdding] = useState("");
  const [addRole, setAddRole] = useState<"crew" | "maintainer" | "lead">("crew");
  const act = (rid: string, role: Row["role"] | "remove") =>
    start(async () => {
      const res = await setProjectMember(projectId, rid, role);
      setErr(res?.error);
      if (!res?.error) haptic("medium");
    });
  const mine = rows.find((x) => x.r.id === meId);
  const outsiders = everyone.filter((p) => !rows.some((x) => x.r.id === p.id));
  return (
    <section className="card p-5" aria-label="Project crew">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="pixel text-sm">Crew · {rows.length}</h2>
        {!mine && <button disabled={busy} onClick={() => act(meId, "crew")} className="btn btn-sm btn-primary"><UserPlus size={14} /> Join crew</button>}
        {mine && mine.role === "crew" && <button disabled={busy} onClick={() => act(meId, "remove")} className="btn btn-sm">Leave</button>}
      </div>
      <ul className="divide-y divide-line">
        {rows.map(({ r, role }) => {
          const pr = PROJECT_ROLES.find((x) => x.id === role)!;
          return (
            <li key={r.id} className="flex items-center gap-3 py-2.5">
              <Link href={`/residents/${r.handle}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar r={r} size={34} />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{r.name}{r.id === meId && <span className="text-muted"> (you)</span>}</span>
                  <span className="block text-xs text-muted">{pr.emoji} {pr.label}</span>
                </span>
              </Link>
              {runs && (
                <select
                  aria-label={`Role for ${r.name}`}
                  disabled={busy}
                  value={role}
                  onChange={(e) => act(r.id, e.target.value as Row["role"] | "remove")}
                  className="input w-auto min-w-0 max-w-[48%] py-2.5 text-sm"
                >
                  {PROJECT_ROLES.map((x) => <option key={x.id} value={x.id}>{x.emoji} {x.label}</option>)}
                  <option value="remove">✕ Remove</option>
                </select>
              )}
            </li>
          );
        })}
        {!rows.length && <li className="py-2 text-sm text-muted">Nobody yet — be the first.</li>}
      </ul>
      {runs && outsiders.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <select aria-label="Add person" value={adding} onChange={(e) => setAdding(e.target.value)} className="input min-w-0 flex-1 basis-40 py-2.5 text-sm">
            <option value="">Add someone…</option>
            {outsiders.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select aria-label="As" value={addRole} onChange={(e) => setAddRole(e.target.value as typeof addRole)} className="input w-auto py-2.5 text-sm">
            {PROJECT_ROLES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
          </select>
          <button disabled={!adding || busy} onClick={() => { act(adding, addRole); setAdding(""); }} className="btn min-h-11">Add</button>
        </div>
      )}
      {err && <p role="status" className="mt-2 text-sm text-red">{err}</p>}
    </section>
  );
}
