"use client";
import Link from "next/link";
import { useKeepForm } from "@/components/useKeepForm";
import { setupHouse } from "@/app/actions";
import { Step } from "./Step";

const PIN = { className: "input text-center text-2xl tracking-[.5em]", inputMode: "numeric" as const, pattern: "\\d{4,8}", minLength: 4, maxLength: 8, type: "password", autoComplete: "new-password", required: true };

/** Step one: who the host is. Saving it founds the house, so nobody else can claim it while you finish the rest. */
export function FoundForm() {
  const { state, onSubmit, pending } = useKeepForm(setupHouse);
  return (
    <Step
      i={0}
      intro="First in, so you run the house: you approve people, set the rules and the rent. Seven short steps, and everything can be changed later."
      error={state?.error}
      pending={pending}
      onSubmit={onSubmit}
      next="Continue"
    >
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input id="name" name="name" className="input" required maxLength={60} autoComplete="name" placeholder="First and last" />
      </div>
      <div>
        <label className="label" htmlFor="practice">Your art <span className="normal-case tracking-normal">(optional)</span></label>
        <input id="practice" name="practice" className="input" maxLength={80} placeholder="Painter, ceramicist, DJ, poet…" />
      </div>
      <div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label" htmlFor="pin">Pick a PIN</label>
            <input id="pin" name="pin" title="4 to 8 digits" aria-describedby="pin-help" {...PIN} />
          </div>
          <div>
            <label className="label" htmlFor="pin2">Again</label>
            <input id="pin2" name="pin2" title="4 to 8 digits" {...PIN} />
          </div>
        </div>
        <p id="pin-help" className="mt-2 text-sm text-muted">4 to 8 digits. You log in by tapping your face and typing it. There&apos;s no email to reset it, so keep it somewhere safe.</p>
      </div>
      {/* The house clock: "today", "late" and the week follow the founder's time zone. */}
      <input type="hidden" name="timezone" ref={(el) => { if (el) el.value = Intl.DateTimeFormat().resolvedOptions().timeZone; }} />
      <p className="text-center text-sm text-muted">House already running? <Link href="/login" className="tap-link font-semibold text-lime">Log in</Link></p>
    </Step>
  );
}
