"use client";
import { useState, useTransition } from "react";
import { Check, Hand } from "lucide-react";
import { claimQuest, completeQuest } from "@/app/actions";
import { burst } from "./Confetti";

export function QuestActions({ id, mine, assigned, status, estMinutes, compact }: { id: string; mine: boolean; assigned: boolean; status: string; estMinutes: number; compact?: boolean }) {
  const [pending, start] = useTransition();
  const [askHours, setAskHours] = useState(false);
  if (status === "done") return null;
  const done = (minutes?: number) =>
    start(async () => {
      burst();
      await completeQuest(id, minutes);
      setAskHours(false);
    });
  if (askHours)
    return (
      <div className="flex flex-wrap items-center gap-1.5 animate-pop">
        <span className="text-xs text-muted">Log time?</span>
        {[estMinutes, 30, 60, 120].filter((v, i, a) => a.indexOf(v) === i).map((m) => (
          <button key={m} className="btn btn-sm" disabled={pending} onClick={() => done(m)}>{m >= 60 ? `${m / 60}h` : `${m}m`}</button>
        ))}
        <button className="btn btn-sm btn-primary" disabled={pending} onClick={() => done()}>Just done</button>
      </div>
    );
  return (
    <div className="flex gap-1.5">
      {!assigned && (
        <button className="btn btn-sm" disabled={pending} onClick={() => start(() => claimQuest(id))}>
          <Hand size={13} /> {compact ? "" : "Claim"}
        </button>
      )}
      {(mine || !assigned) && (
        <button className="btn btn-sm btn-primary" disabled={pending} onClick={() => setAskHours(true)}>
          <Check size={13} /> {compact ? "" : "Done"}
        </button>
      )}
    </div>
  );
}
