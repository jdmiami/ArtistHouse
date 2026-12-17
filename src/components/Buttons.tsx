"use client";
import { useState, useTransition } from "react";
import { Pencil, Trash2, BadgeCheck } from "lucide-react";
import { deleteLog, deleteQuest, verifyLog, verifyQuest } from "@/app/actions";
import type { Project, Quest, Resident } from "@/lib/game";
import { Modal, QuestForm } from "./NewQuest";

export function EditQuestButton({ quest, residents, projects }: { quest: Quest; residents: Resident[]; projects: Project[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="btn btn-sm" onClick={() => setOpen(true)}><Pencil size={13} /> Edit</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Edit quest">
        <QuestForm quest={quest} residents={residents} projects={projects} />
      </Modal>
    </>
  );
}

export function DeleteQuestButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button className="btn btn-sm text-red" disabled={pending} onClick={() => confirm("Delete this quest for everyone?") && start(() => deleteQuest(id))}>
      <Trash2 size={13} /> Delete
    </button>
  );
}

export function VerifyQuestButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button className="btn btn-sm text-cyan" disabled={pending} onClick={() => start(() => verifyQuest(id))}><BadgeCheck size={13} /> Verify</button>;
}

export function LogRowActions({ id, canVerify, canDelete, verified }: { id: string; canVerify: boolean; canDelete: boolean; verified: boolean }) {
  const [pending, start] = useTransition();
  return (
    <span className="flex gap-1">
      {canVerify && !verified && <button className="btn btn-sm h-10 w-10 justify-center px-0 text-cyan" title="Verify" aria-label="Verify hours" disabled={pending} onClick={() => start(() => verifyLog(id))}><BadgeCheck size={16} /></button>}
      {canDelete && <button className="btn btn-sm h-10 w-10 justify-center px-0 text-red" title="Delete" aria-label="Delete entry" disabled={pending} onClick={() => confirm("Delete this entry?") && start(() => deleteLog(id))}><Trash2 size={16} /></button>}
    </span>
  );
}
