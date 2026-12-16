"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useState } from "react";
import { Settings, Heart, Shield } from "lucide-react";
import { adminUpdateResident, giveKudos, updateProfile, updateSettings } from "@/app/actions";
import type { Resident } from "@/lib/game";
import { AvatarPicker } from "./AvatarPicker";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";

export function EditProfileButton({ me }: { me: Resident }) {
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
            <div><label className="label">Weekly hours</label><input name="hours" type="number" min={0} max={60} step={0.5} className="input" defaultValue={me.weekly_commitment_hours} /></div>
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

export function AdminResidentForm({ r }: { r: Resident }) {
  const { state, onSubmit, pending } = useKeepForm(adminUpdateResident);
  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-4 sm:items-end">
      <input type="hidden" name="id" value={r.id} />
      <div>
        <label className="label">Role</label>
        <select name="role" className="input" defaultValue={r.role}>
          <option value="resident">Resident</option><option value="steward">Steward</option><option value="admin">Admin</option>
        </select>
      </div>
      <div><label className="label">Weekly hours</label><input name="hours" type="number" min={0} max={60} step={0.5} className="input" defaultValue={r.weekly_commitment_hours} /></div>
      <div><label className="label">Reset PIN</label><input name="reset_pin" type="password" inputMode="numeric" pattern="\d{4,8}" className="input" placeholder="new PIN" /></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={r.active} className="accent-[var(--lime)]" /> Active resident</label>
      <div className="sm:col-span-4 flex items-center gap-3"><SubmitButton pending={pending} className="btn btn-sm"><Shield size={13} /> Apply</SubmitButton><FormMessage state={state} /></div>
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
