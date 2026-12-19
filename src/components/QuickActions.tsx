"use client";
import Link from "next/link";
import { Camera, Clock, Plus, Sparkles } from "lucide-react";
import { NewQuestButton } from "./NewQuest";
import { openOracle } from "./Nav";
import { openSnap } from "./SnapQuest";
import type { Project, Resident } from "@/lib/game";

// Paper stickers: ink outline, a riso shadow in each tile's own ink; pressing pushes it flat onto the page.
const TILE = "flex min-h-14 flex-col items-center justify-center gap-1.5 rounded-md border-[1.5px] border-text/80 bg-panel px-1 py-3.5 text-center text-xs font-bold leading-tight text-text shadow-[3px_3px_0_var(--c)] transition-[transform,box-shadow] duration-75 active:translate-x-[3px] active:translate-y-[3px] active:shadow-none max-[359px]:flex-row max-[359px]:gap-2 max-[359px]:py-3";

/** Four big thumb targets for the things people actually do from a phone. */
export function QuickActions({ residents, projects, suggestion }: { residents: Resident[]; projects: Project[]; suggestion: { name: string; reason: string } | null }) {
  return (
    <div className="grid grid-cols-4 gap-2 max-[359px]:grid-cols-2 md:hidden">
      <Link href="/exchange#log" className={`${TILE} -rotate-1 [--c:var(--cyan)]`}>
        <Clock size={22} className="text-cyan" /> Log hours
      </Link>
      <NewQuestButton residents={residents} projects={projects} suggestion={suggestion} className={`${TILE} rotate-1 [--c:var(--lime)]`}>
        <Plus size={22} className="text-lime" /> New quest
      </NewQuestButton>
      <button onClick={() => openSnap()} className={`${TILE} -rotate-[.5deg] [--c:var(--amber)]`}>
        <Camera size={22} className="text-amber" /> Snap it
      </button>
      <button onClick={() => openOracle()} className={`${TILE} rotate-[1.5deg] [--c:var(--pink)]`}>
        <Sparkles size={22} className="text-pink" /> Oracle
      </button>
    </div>
  );
}
