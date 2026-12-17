"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { joinHouse } from "@/app/actions";
import { AvatarPicker } from "@/components/AvatarPicker";
import { FormMessage, SubmitButton } from "@/components/SubmitButton";

export function JoinForm({ invite }: { invite?: string }) {
  const { state, onSubmit, pending } = useKeepForm(joinHouse);
  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6">
      <AvatarPicker />
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="name">Name</label>
          <input id="name" name="name" className="input" required placeholder="Your name" />
        </div>
        <div>
          <label className="label" htmlFor="practice">Your practice</label>
          <input id="practice" name="practice" className="input" placeholder="Painter, ceramicist, DJ…" />
        </div>
        <div>
          <label className="label" htmlFor="pin">Choose a PIN (4–8 digits)</label>
          <input id="pin" name="pin" className="input" inputMode="numeric" pattern="\d{4,8}" type="password" required />
        </div>
        <div>
          <label className="label" htmlFor="hours">Weekly work-exchange hours</label>
          <input id="hours" name="hours" className="input" type="number" min={0} max={60} step={0.5} defaultValue={8} />
        </div>
      </div>
      {invite ? (
        <input type="hidden" name="invite_token" value={invite} />
      ) : (
        <div>
          <label className="label" htmlFor="invite_code">Invite code</label>
          <input id="invite_code" name="invite_code" className="input" required autoComplete="off" />
        </div>
      )}
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full" pendingText="Moving in…">Move in 🔑</SubmitButton>
    </form>
  );
}
