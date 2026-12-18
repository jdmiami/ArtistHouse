"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useState } from "react";
import { Settings, Heart, Shield } from "lucide-react";
import { adminUpdateResident, giveKudos, updateHousePage, updateProfile, updateSettings } from "@/app/actions";
import { TITLES, type Cap } from "@/lib/roles";
import type { Resident } from "@/lib/game";
import { AvatarPicker } from "./AvatarPicker";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";

export function EditProfileButton({ me, canSetHours }: { me: Resident; canSetHours: boolean }) {
  const [open, setOpen] = useState(false);
  const { state, onSubmit, pending } = useKeepForm(updateProfile);
  return (
    <>
      <button className="btn btn-sm" onClick={() => setOpen(true)}><Settings size={13} /> Edit profile</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Your character">
        <form onSubmit={onSubmit} className="space-y-4">
          <AvatarPicker initial={{ style: me.avatar_style, seed: me.avatar_seed, bg: me.avatar_bg }} />
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Name</label><input name="name" className="input" defaultValue={me.name} required /></div>
            <div><label className="label">Practice</label><input name="practice" className="input" defaultValue={me.practice ?? ""} placeholder="Sculptor" /></div>
            <div><label className="label">Room</label><input name="room" className="input" defaultValue={me.room ?? ""} placeholder="Studio 3" /></div>
            {canSetHours && <div><label className="label">Weekly hours</label><input name="hours" type="number" min={0} max={60} step={0.5} className="input" defaultValue={me.weekly_commitment_hours} /></div>}
          </div>
          <div><label className="label">Bio</label><textarea name="bio" rows={3} className="input" defaultValue={me.bio ?? ""} placeholder="What you make, what you're good at fixing, what you'd love help with." /></div>
          <div><label className="label">New PIN (optional)</label><input name="new_pin" type="password" inputMode="numeric" pattern="\d{4,8}" className="input" placeholder="leave blank to keep" /></div>
          <FormMessage state={state} />
          <SubmitButton pending={pending} className="btn btn-primary w-full">Save</SubmitButton>
        </form>
      </Modal>
    </>
  );
}

export function KudosForm({ to }: { to: Resident }) {
  const { state, onSubmit, pending, resetKey } = useKeepForm(giveKudos);
  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-2 sm:flex-row" key={resetKey}>
      <input type="hidden" name="to_id" value={to.id} />
      <input name="note" className="input" placeholder={`Thank ${to.name.split(" ")[0]} for…`} maxLength={280} />
      <SubmitButton pending={pending} className="btn btn-pink"><Heart size={14} /> Send kudos</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}

export function AdminResidentForm({ r, caps, top }: { r: Resident; caps: Cap[]; top: boolean }) {
  const { state, onSubmit, pending } = useKeepForm(adminUpdateResident);
  const people = caps.includes("people");
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="id" value={r.id} />
      {people && (
        <fieldset>
          <legend className="label">House roles <span className="normal-case tracking-normal text-muted">— tap all that apply</span></legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {TITLES.map((t) => {
              const locked = t.id === "owner" && !top;
              return (
                <label key={t.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line p-3 has-[:checked]:border-lime/60 has-[:checked]:bg-lime/5 ${locked ? "opacity-50" : ""}`}>
                  <input type="checkbox" name={`title_${t.id}`} defaultChecked={r.titles.includes(t.id)} disabled={locked} className="mt-1 accent-[var(--lime)]" />
                  {locked && r.titles.includes(t.id) && <input type="hidden" name={`title_${t.id}`} value="on" />}
                  <span>
                    <span className="font-semibold">{t.emoji} {t.label}</span>
                    <span className="block text-xs text-muted">{t.blurb}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
        {people && (
          <div>
            <label className="label" htmlFor={`role-${r.id}`}>Access</label>
            <select id={`role-${r.id}`} name="role" className="input" defaultValue={r.role} disabled={!top && r.role === "admin"}>
              <option value="resident">Resident</option><option value="steward">Steward (quests + hours)</option>
              {(top || r.role === "admin") && <option value="admin">Admin (everything)</option>}
            </select>
          </div>
        )}
        {caps.includes("hours") && (
          <div><label className="label" htmlFor={`hours-${r.id}`}>Weekly exchange hours</label><input id={`hours-${r.id}`} name="hours" type="number" min={0} max={60} step={0.5} className="input" defaultValue={r.weekly_commitment_hours} /></div>
        )}
        {people && <div><label className="label" htmlFor={`pin-${r.id}`}>Reset PIN</label><input id={`pin-${r.id}`} name="reset_pin" type="password" inputMode="numeric" pattern="\d{4,8}" className="input" placeholder="new PIN" /></div>}
        {people && <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={r.active} className="accent-[var(--lime)]" /> Active resident</label>}
      </div>
      <div className="flex items-center gap-3"><SubmitButton pending={pending} className="btn btn-sm"><Shield size={13} /> Apply</SubmitButton><FormMessage state={state} /></div>
    </form>
  );
}

export function HouseSettingsForm({ name, invite }: { name: string; invite: string }) {
  const { state, onSubmit, pending } = useKeepForm(updateSettings);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-3 sm:items-end">
      <div><label className="label">House name</label><input name="house_name" className="input" defaultValue={name} /></div>
      <div><label className="label">Invite code</label><input name="invite_code" className="input" defaultValue={invite} minLength={4} /></div>
      <SubmitButton pending={pending} className="btn">Save</SubmitButton>
      <div className="sm:col-span-3"><FormMessage state={state} /></div>
    </form>
  );
}

export function HousePageForm({ name, welcome, rules, timezone, zones }: { name: string; welcome: string | null; rules: string | null; timezone: string; zones: string[] }) {
  const { state, onSubmit, pending } = useKeepForm(updateHousePage);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div><label className="label" htmlFor="hp-name">House name</label><input id="hp-name" name="house_name" className="input" defaultValue={name} maxLength={80} /></div>
      <div>
        <label className="label" htmlFor="hp-tz">House time zone <span className="normal-case tracking-normal text-muted">— when &ldquo;today&rdquo;, &ldquo;late&rdquo; and the week start</span></label>
        <select id="hp-tz" name="timezone" className="input" defaultValue={timezone}>
          {zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="hp-welcome">Welcome notice <span className="normal-case tracking-normal text-muted">— pinned on everyone&apos;s hub</span></label>
        <textarea id="hp-welcome" name="welcome" rows={2} maxLength={600} className="input" defaultValue={welcome ?? ""} placeholder="Open studios this Saturday! Kitchen deep clean before Friday." />
      </div>
      <div>
        <label className="label" htmlFor="hp-rules">House rules <span className="normal-case tracking-normal text-muted">— one per line</span></label>
        <textarea id="hp-rules" name="rules" rows={6} maxLength={6000} className="input" defaultValue={rules ?? ""} placeholder={"Quiet hours 11pm–8am\nClean as you go in the kitchen\nGuests over 3 nights: ask the house"} />
      </div>
      <div className="flex items-center gap-3"><SubmitButton pending={pending} className="btn btn-sm btn-primary">Save house page</SubmitButton><FormMessage state={state} /></div>
    </form>
  );
}
