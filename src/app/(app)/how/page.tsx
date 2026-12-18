import { requireMe } from "@/lib/session";
import { getSettings } from "@/lib/data";
import { CAP_LABEL, PROJECT_ROLES, TITLES, can } from "@/lib/roles";
import { HousePageForm } from "@/components/ProfileForms";
import { LEVEL_TITLES, PRIORITIES, XP_PER_HOUR, XP_PER_KUDOS, badgesFor } from "@/lib/game";
import { HELP_TEXT } from "@/lib/parse";

const PRINCIPLES = [
  ["🕰️", "Chronological, always", "The house log shows what happened, newest first. Nothing is boosted, hidden, or re-ordered for engagement."],
  ["⚖️", "Fair rotation you can read", "When you pick “Fair rotation”, the app suggests whoever has the fewest open quests, then whoever is furthest from this week's hours. That's the whole formula."],
  ["🔤", "Alphabetical, not ranked", "Residents and the weekly effort board are sorted A→Z. There is no leaderboard. Levels show experience, never worth."],
  ["🔕", "No pings, no streak guilt", "No push notifications, no dark patterns, no infinite scroll. Open it when you want to."],
  ["📤", "Your data is yours", "Export the hours ledger as CSV any time. Nothing is sold, tracked, or sent to ad networks. Avatars are generated on our own server."],
  ["🤝", "Humans verify humans", "The property manager and project leads verify finished quests; the work-exchange manager verifies hours. Kudos are peer thanks, not ratings."],
  ["🏗️", "Free work is thanked, never hidden", "When the owner buys an amenity for everyone, setting it up is free work: it earns XP and the House Builder badge, and is shown separately — it never counts toward (or against) your work-exchange hours."],
];

export default async function HowPage() {
  const me = await requireMe();
  const settings = await getSettings();
  const rules = (settings?.rules ?? "").split("\n").map((l) => l.trim()).filter(Boolean);
  const sampleBadges = badgesFor({ xp: 0, questsDone: 0, minutesTotal: 0, minutesThisWeek: 0, kudosReceived: 0, kudosGiven: 0, byCategory: {}, openAssigned: 0, streakWeeks: 0, freeMinutesTotal: 0, freeMinutesThisWeek: 0 }, 8);
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="card relative overflow-hidden p-6 sm:p-8">
        <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-lime/20 blur-3xl" />
        <p className="pixel text-xs text-pink">The rules of the house</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-4xl">No algorithm. Just the house.</h1>
        <p className="mt-3 max-w-2xl text-muted">
          This app is a shared to-do list for the place we live and make art in, with a game layer to make care-work visible and a little more fun.
          Every rule is on this page. If it isn&apos;t written here, the app doesn&apos;t do it.
        </p>
      </header>

      {(rules.length > 0 || can(me, "pages")) && (
        <section id="house-rules" className="card p-5 sm:p-6">
          <h2 className="pixel mb-3 text-sm text-lime">{settings?.house_name ?? "Our"} house rules</h2>
          {rules.length ? (
            <ol className="list-decimal space-y-1.5 pl-5 text-[15px]">{rules.map((r, i) => <li key={i}>{r}</li>)}</ol>
          ) : (
            <p className="text-sm text-muted">No house rules written yet.</p>
          )}
          {can(me, "pages") && settings && (
            <details className="mt-4 rounded-xl border border-line p-3">
              <summary className="cursor-pointer text-sm font-semibold text-lime">📝 Edit the house page</summary>
              <div className="mt-3"><HousePageForm name={settings.house_name} welcome={settings.welcome} rules={settings.rules} timezone={settings.timezone ?? "UTC"} zones={Intl.supportedValuesOf("timeZone").includes(settings.timezone ?? "UTC") ? Intl.supportedValuesOf("timeZone") : [settings.timezone ?? "UTC", ...Intl.supportedValuesOf("timeZone")]} /></div>
            </details>
          )}
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2">
        {PRINCIPLES.map(([e, t, d]) => (
          <div key={t} className="card p-5">
            <p className="text-2xl">{e}</p>
            <h2 className="mt-2 font-bold">{t}</h2>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section id="roles" className="card p-5 sm:p-6">
        <h2 className="pixel mb-1 text-sm">Roles</h2>
        <p className="mb-4 text-sm text-muted">One person can hold several roles. Admins (or the owner and community leader) hand them out on each resident&apos;s page.</p>
        <div className="grid gap-2 sm:grid-cols-2">
          {TITLES.map((t) => (
            <div key={t.id} className="rounded-xl border border-line p-3">
              <p className="font-semibold">{t.emoji} {t.label}</p>
              <p className="text-xs text-muted">{t.blurb}</p>
              <p className="mt-1 text-[11px] text-cyan">Can: {t.caps.map((c) => CAP_LABEL[c]).join(" · ")}</p>
            </div>
          ))}
        </div>
        <h3 className="label mt-5">On each project</h3>
        <div className="grid gap-2 sm:grid-cols-3">
          {PROJECT_ROLES.map((r) => (
            <div key={r.id} className="rounded-xl border border-line p-3">
              <p className="font-semibold">{r.emoji} {r.label}</p>
              <p className="text-xs text-muted">{r.blurb}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted">Leads and maintainers of a project also run its sub-projects. Anyone can start a project (and leads it), or join one as crew.</p>
      </section>

      <section className="card p-6">
        <h2 className="pixel mb-4 text-sm">How XP works</h2>
        <ul className="space-y-2 text-sm">
          <li>🏆 Completing a quest: its XP value {PRIORITIES.filter((p) => p.bonus).map((p) => `(+${p.bonus} if ${p.label.toLowerCase()})`).join(" ")}</li>
          <li>⏳ Logging work-exchange hours: {XP_PER_HOUR} XP per hour</li>
          <li>🏗️ Free work on house upgrades: also {XP_PER_HOUR} XP per hour, tracked apart from your exchange hours</li>
          <li>💖 Receiving kudos: {XP_PER_KUDOS} XP each</li>
          <li>📈 Level n needs 50 × n² XP total. Titles: {LEVEL_TITLES.join(" → ")}</li>
          <li>👾 The Entropy Beast&apos;s HP = XP of every urgent or overdue quest. House health = 100 − 8×overdue − 10×urgent − 3×high.</li>
          <li>🔁 Recurring quests respawn with a new due date when completed.</li>
        </ul>
      </section>

      <section className="card p-6">
        <h2 className="pixel mb-4 text-sm">Badges</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {sampleBadges.map((b) => (
            <div key={b.id} className="rounded-xl border border-line p-3">
              <span className="text-xl">{b.emoji}</span> <span className="text-sm font-semibold">{b.name}</span>
              <p className="text-xs text-muted">{b.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card p-6">
        <h2 className="pixel mb-2 text-sm text-pink">The House Oracle</h2>
        <p className="text-sm text-muted">
          Press <kbd className="chip">⌘K</kbd> or <kbd className="chip">/</kbd> (or tap ✦). Talk normally — a small free AI model turns it into actions.
          If the AI is unavailable, or you start with “/”, a built-in offline parser handles these patterns:
        </p>
        <pre className="mt-3 overflow-x-auto rounded-xl bg-well p-4 text-xs leading-relaxed text-cyan">{HELP_TEXT}</pre>
        <p className="mt-3 text-xs text-muted">The Oracle can add, update, claim and complete quests, start projects, log your hours and send kudos. It can never delete anything.</p>
      </section>
    </div>
  );
}
