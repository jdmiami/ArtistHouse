"use client";
import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteMyAccount } from "@/app/actions";
import { useKeepForm } from "./useKeepForm";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";
import { clearOfflineData } from "./Offline";

/** In-app account deletion (required by the App Store and Google Play for apps with sign-up). */
export function DeleteAccount({ isAdmin, alone }: { isAdmin: boolean; alone: boolean }) {
  const [open, setOpen] = useState(false);
  const { state, onSubmit, pending } = useKeepForm(async (prev, f) => {
    clearOfflineData();
    return deleteMyAccount(prev, f);
  });
  return (
    <section id="delete" className="card scroll-mt-4 border-red/25 p-4 md:p-5">
      <h2 className="pixel text-sm text-red">Delete my account</h2>
      <p className="mt-1 text-sm text-muted">Removes you, your hours, kudos you received, your comments and your log lines from the house. This can&apos;t be undone.</p>
      <button className="btn btn-sm mt-3 border-red/40 text-red" onClick={() => setOpen(true)}>
        <Trash2 size={14} /> Delete my account…
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Delete my account">
        <form onSubmit={onSubmit} className="space-y-4">
          <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
            <li>Your profile, avatar, hours, received kudos, comments and activity lines are deleted.</li>
            <li>Quests and projects you were on stay, but become unassigned.</li>
            {isAdmin && !alone && <li>If you&apos;re the only admin, the longest-standing resident becomes admin.</li>}
            {alone && <li className="text-red">You&apos;re the last resident: the whole house (all quests, projects and settings) is deleted.</li>}
          </ul>
          <div>
            <label className="label" htmlFor="del-pin">Your PIN</label>
            <input id="del-pin" name="pin" type="password" inputMode="numeric" autoComplete="current-password" className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="del-confirm">Type DELETE to confirm</label>
            <input id="del-confirm" name="confirm" className="input" autoCapitalize="characters" autoComplete="off" required />
          </div>
          <FormMessage state={state} />
          <SubmitButton pending={pending} pendingText="Deleting…" className="btn w-full border-transparent bg-red text-ink">Delete forever</SubmitButton>
        </form>
      </Modal>
    </section>
  );
}
