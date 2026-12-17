import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell, SUPPORT_EMAIL } from "@/components/LegalShell";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalShell title="Privacy policy" updated="December 17, 2026">
      <p>
        This app is a private tool for the residents of one artist house to share maintenance work, log work-exchange hours and plan projects.
        There are no ads, no tracking, no analytics and no selling of data. Only people who joined your house with its invite code can see what is in it.
      </p>
      <section>
        <h2>What we store</h2>
        <ul>
          <li>Your profile: the name you choose, a handle, your role, avatar settings, and optional bio, practice and room.</li>
          <li>Your PIN, stored only as a salted one-way hash (scrypt). Nobody can read it back.</li>
          <li>What you do in the house: quests you create, take or finish, comments, kudos, work hours, projects, perk ideas and votes, and the house activity feed.</li>
          <li>Photos you choose to add to a quest as before/after proof. They are shrunk on your phone first, only people in your house can see them, and the author or a quest manager can delete them at any time.</li>
          <li>One sign-in cookie that keeps you logged in for up to 60 days.</li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t collect</h2>
        <ul>
          <li>No email, phone number, contacts, location or microphone. The camera and photo library are used only when you tap to add a quest photo, and only the photo you pick is uploaded.</li>
          <li>No advertising identifiers, no third-party analytics or crash trackers, no cross-app tracking.</li>
          <li>Avatars are drawn on our own server from a random seed; no avatar service ever sees your name.</li>
        </ul>
      </section>
      <section>
        <h2>Who processes it</h2>
        <ul>
          <li><b>Vercel</b> hosts the app. <b>Supabase</b> hosts the database, encrypted at rest.</li>
          <li>
            <b>The Oracle (AI commands)</b>: simple commands are understood on our own server. For anything else, your command text plus a
            snapshot of the house (resident names and handles, this week&apos;s hours, project names and open quest titles) is sent through the Vercel AI
            Gateway to an AI model (Google Gemini) to work out what you meant. We don&apos;t store the command text; only what it creates, like a new
            quest, is saved.
          </li>
          <li>Your phone&apos;s app store (Apple or Google) handles the download, under their own privacy policies.</li>
        </ul>
      </section>
      <section>
        <h2>Who can see it</h2>
        <p>Residents of your house can see profiles, quests, hours and the activity feed. House admins can change roles, deactivate residents and export hours as a spreadsheet for the work-exchange agreement.</p>
      </section>
      <section>
        <h2>Keeping and deleting it</h2>
        <p>
          Data stays until you or an admin delete it. You can delete your account at any time inside the app: <b>Menu → Delete my account</b> (or the bottom of your own
          character page). That permanently removes your profile, hours, kudos you received, your comments and your activity lines. Quests you
          were on stay for the house, unassigned. If you are the last resident, the whole house is deleted.
        </p>
      </section>
      <section>
        <h2>Children</h2>
        <p>The app is meant for adult residents of a shared house and is not directed at children under 13.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Questions or requests: {SUPPORT_EMAIL ? <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a> : "ask your house admin"}. See also the <Link href="/support">support page</Link>.
          If this policy changes, the date above changes and the app will show it.
        </p>
      </section>
    </LegalShell>
  );
}
