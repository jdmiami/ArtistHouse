"use client";
import Link from "next/link";
import { Camera, Clock, Plus, Sparkles } from "lucide-react";
import { NewQuestButton } from "./NewQuest";
import { openOracle } from "./Nav";
import { openSnap } from "./SnapQuest";
import type { Project, Resident } from "@/lib/game";

const TILE = "flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-2xl border px-1 py-3.5 text-center text-xs font-bold leading-tight transition active:scale-95 max-[359px]:flex-row max-[359px]:gap-2 max-[359px]:py-3";

/** Four big thumb targets for the things people actually do from a phone. */
export function QuickActions({ residents, projects, suggestion }: { residents: Resident[]; projects: Project[]; suggestion: { name: string; reason: string } | null }) {
  return (
    <div className="grid grid-cols-4 gap-2 max-[359px]:grid-cols-2 md:hidden">
      <Link href="/exchange#log" className={`${TILE} border-cyan/30 bg-cyan/10 text-cyan`}>
        <Clock size={22} /> Log hours
      </Link>
      <NewQuestButton residents={residents} projects={projects} suggestion={suggestion} className={`${TILE} border-lime/30 bg-lime/10 text-lime`}>
        <Plus size={22} /> New quest
      </NewQuestButton>
      <button onClick={() => openSnap()} className={`${TILE} border-amber/30 bg-amber/10 text-amber`}>
        <Camera size={22} /> Snap it
      </button>
      <button onClick={() => openOracle()} className={`${TILE} border-pink/30 bg-pink/10 text-pink`}>
        <Sparkles size={22} /> Oracle
      </button>
    </div>
  );
}
