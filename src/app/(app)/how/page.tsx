import { requireMe } from "@/lib/session";
import { LEVEL_TITLES, PRIORITIES, XP_PER_HOUR, XP_PER_KUDOS, badgesFor } from "@/lib/game";
import { HELP_TEXT } from "@/lib/parse";

const PRINCIPLES = [
  ["🕰️", "Chronological, always", "The house log shows what happened, newest first. Nothing is boosted, hidden, or re-ordered for engagement."],
  ["⚖️", "Fair rotation you can read", "When you pick “Fair rotation”, the app suggests whoever has the fewest open quests, then whoever is furthest from this week's hours. That's the whole formula."],
  ["🔤", "Alphabetical, not ranked", "Residents and the weekly effort board are sorted A→Z. There is no leaderboard. Levels show experience, never worth."],
  ["🔕", "No pings, no streak guilt", "No push notifications, no dark patterns, no infinite scroll. Open it when you want to."],
  ["📤", "Your data is yours", "Export the hours ledger as CSV any time. Nothing is sold, tracked, or sent to ad networks. Avatars are generated on our own server."],
  ["🤝", "Humans verify humans", "Stewards can verify finished quests and logged hours. Kudos are peer thanks, not ratings."],
];

export default async function HowPage() {
  await requireMe();
  const sampleBadges = badgesFor({ xp: 0, questsDone: 0, minutesTotal: 0, minutesThisWeek: 0, kudosReceived: 0, kudosGiven: 0, byCategory: {}, openAssigned: 0, streakWeeks: 0 }, 8);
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

      <section className="grid gap-3 sm:grid-cols-2">
        {PRINCIPLES.map(([e, t, d]) => (
          <div key={t} className="card p-5">
            <p className="text-2xl">{e}</p>
            <h2 className="mt-2 font-bold">{t}</h2>
            <p className="mt-1 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className="card p-6">
        <h2 className="pixel mb-4 text-sm">How XP works</h2>
        <ul className="space-y-2 text-sm">
          <li>🏆 Completing a quest: its XP value {PRIORITIES.filter((p) => p.bonus).map((p) => `(+${p.bonus} if ${p.label.toLowerCase()})`).join(" ")}</li>
          <li>⏳ Logging work-exchange hours: {XP_PER_HOUR} XP per hour</li>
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
        <pre className="mt-3 overflow-x-auto rounded-xl bg-black/40 p-4 text-xs leading-relaxed text-cyan">{HELP_TEXT}</pre>
        <p className="mt-3 text-xs text-muted">The Oracle can add, update, claim and complete quests, start projects, log your hours and send kudos. It can never delete anything.</p>
      </section>
    </div>
  );
}
