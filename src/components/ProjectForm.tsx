"use client";
import { useKeepForm } from "@/components/useKeepForm";
import { useState } from "react";
import { Plus, Pencil } from "lucide-react";
import { createProject, updateProject } from "@/app/actions";
import type { Project, Resident } from "@/lib/game";
import { printOf } from "@/lib/theme";
import { Modal } from "./NewQuest";
import { FormMessage, SubmitButton } from "./SubmitButton";

const COLORS = ["#3df2ff", "#c6ff3d", "#ff4fd8", "#ffb13d", "#9b7bff", "#ff6b4a", "#2bd99f"];
const EMOJIS = ["🛠️", "🎨", "🌿", "🏗️", "🖼️", "🎪", "🔊", "🪴", "🧱", "💡", "🚿", "🪟"];

function ProjectForm({ project, residents, parent }: { project?: Project; residents: Resident[]; parent?: Pick<Project, "id" | "title" | "emoji" | "color"> }) {
  const { state, onSubmit, pending } = useKeepForm(project ? updateProject : createProject);
  const [emoji, setEmoji] = useState(project?.emoji ?? "🛠️");
  const [color, setColor] = useState(project?.color ?? parent?.color ?? "#3df2ff");
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      {project && <input type="hidden" name="id" value={project.id} />}
      {parent && <input type="hidden" name="parent_id" value={parent.id} />}
      {parent && <p className="chip">↳ Sub-project of {parent.emoji} {parent.title}</p>}
      <input type="hidden" name="emoji" value={emoji} />
      <input type="hidden" name="color" value={color} />
      <div>
        <label className="label">Project name</label>
        <input name="title" className="input text-base" required defaultValue={project?.title} placeholder={parent ? "Planting beds" : "Rooftop garden"} />
      </div>
      <div>
        <label className="label">What & why</label>
        <textarea name="description" rows={3} className="input" defaultValue={project?.description ?? ""} placeholder="The goal, what done looks like, what we need." />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {EMOJIS.map((e) => (
          <button type="button" key={e} aria-label={`Icon ${e}`} onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="tile grid h-11 w-11 place-items-center text-lg">{e}</button>
        ))}
      </div>
      <div className="flex gap-2">
        {COLORS.map((c) => (
          <button type="button" key={c} aria-label={`Color ${c}`} onClick={() => setColor(c)} className={`h-9 w-9 rounded-full border-[1.5px] border-text/70 ${color === c ? "ring-2 ring-text ring-offset-2 ring-offset-[var(--ink)]" : ""}`} style={{ background: printOf(c) }} />
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div>
          <label className="label">Lead</label>
          <select name="lead_id" className="input" defaultValue={project?.lead_id ?? ""}>
            <option value="">{project ? "No lead" : "Me"}</option>
            {residents.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Status</label>
          <select name="status" className="input" defaultValue={project?.status ?? "active"}>
            <option value="idea">💭 Idea</option><option value="active">🔥 Active</option><option value="paused">⏸ Paused</option><option value="done">✅ Done</option>
          </select>
        </div>
        <div className="col-span-2 sm:col-span-1">
          <label className="label">Target date</label>
          <input type="date" name="due_date" className="input" defaultValue={project?.due_date ?? ""} />
        </div>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} className="btn btn-primary w-full">{project ? "Save project" : "Start project 🚀"}</SubmitButton>
    </form>
  );
}

export function ProjectButton({ project, residents, parent }: { project?: Project; residents: Resident[]; parent?: Pick<Project, "id" | "title" | "emoji" | "color"> }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={`btn btn-sm ${project || parent ? "" : "btn-primary"}`} onClick={() => setOpen(true)}>
        {project ? <><Pencil size={13} /> Edit</> : parent ? <><Plus size={14} /> Sub-project</> : <><Plus size={14} /> New project</>}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={project ? "Edit project" : parent ? "New sub-project" : "New project"}>
        <ProjectForm project={project} residents={residents} parent={parent} />
      </Modal>
    </>
  );
}
