import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";

export const metadata: Metadata = { title: "Support" };

const FAQ: [string, React.ReactNode][] = [
  ["How do I join my house?", "Scan the invite QR a host shows you (or open their invite link), then pick a name, an avatar and a 4–8 digit PIN. No QR? Tap “Join the house” on the sign-in screen. Either way, a host approves you."],
  ["How do I write to a manager privately?", <>Open <Link href="/messages">Chat → Private</Link> and pick one person. Only the two of you can read it in the app. Applying? Tap “Message a manager” on your waiting screen.</>],
  ["I applied. How do I check on it?", "Tap Log in, then “Already applied?” at the bottom. Type the name you applied with and your PIN."],
  ["I forgot my PIN.", "Ask a host in person: they can reset it from your character page (Admin section). After 5 wrong tries, sign-in pauses for 15 minutes to keep the house safe."],
  ["How do I log work-exchange hours?", "Tap Hours in the dock (or ask the Oracle: “log 2h garden”). Hours count toward your weekly commitment. Logged with no signal? They sync automatically when you're back online."],
  ["What is the Oracle?", "The sparkle button in the middle of the dock. Type plain commands like “add fix the leaking sink in the kitchen, urgent, assign to Maya” and it does it."],
  ["How do I delete my account?", <>Menu → Delete my account, or the bottom of your own character page. Enter your PIN and type DELETE. It&apos;s permanent. Details are in the <Link href="/privacy">privacy policy</Link>.</>],
  ["Something is broken.", "Pull down to refresh first. If it persists, message a manager (below) with what you tapped and what you saw."],
];

export default function Support() {
  return (
    <LegalShell title="Support" updated="December 23, 2026">
      <section className="space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card p-4 [&_summary]:cursor-pointer">
            <summary className="marker text-xl leading-tight">{q}</summary>
            <p className="mt-2 text-muted">{a}</p>
          </details>
        ))}
      </section>
      <section className="card p-5">
        <h2>Contact</h2>
        <p>
          <Link href="/messages">Send a manager a private message</Link>. You pick who gets it, and they answer in the app. Can&apos;t sign in? Ask any host in person.
        </p>
      </section>
    </LegalShell>
  );
}
