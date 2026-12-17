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
          <li>
            Chat messages you send in the house chat or on a quest, and any photo you attach (shrunk on your phone first). Only people in your house
            can read them. You can delete your own messages; admins can remove any message; deleting your account deletes all of yours.
          </li>
          <li>If you use the work timer: when it started and which quest it is for, until you stop it and it becomes a normal hours entry.</li>
          <li>One sign-in cookie that keeps you logged in for up to 60 days.</li>
          <li>
            If you add the home screen widget: a small copy of your hours this week, your next quest and the Entropy Beast, plus a read-only widget
            key, kept on your phone so the widget can refresh itself. The key can only read those numbers, never sign in, and lasts 30 days.
            Signing out clears it.
          </li>
          <li>
            If you turn on notifications: a push address for that phone or browser (issued by Apple, Google or your browser&apos;s push service) and
            which alerts you picked. Turning them off, signing out from offline data, or deleting your account removes it.
          </li>
          <li>
            If you turn on Face ID or fingerprint unlock in the app: a random key kept on your phone in its secure keychain, behind your Face ID or
            fingerprint. We store only a one-way hash of it, plus a label like &ldquo;iPhone&rdquo;. Your face and fingerprints never leave your phone and
            we never see them. You can remove a phone at any time on your character page.
          </li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t collect</h2>
        <ul>
          <li>No email, phone number, contacts or location.</li>
          <li>
            The camera and photo library are used only when you tap to add a quest photo, snap a quest or scan a room tag. Only the photo you pick is
            uploaded; room-tag scans are read on your phone and never leave it.
          </li>
          <li>
            The microphone is used only while you hold the Oracle button to talk. Your phone (Apple or Google speech recognition, or your browser&apos;s)
            turns speech into text; we receive only that text, the same as a typed command, and never any audio.
          </li>
          <li>
            Invite links and QR codes carry no personal data: just a signed ticket that expires (1 or 7 days) and can be cancelled by an admin at any time.
          </li>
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
          <li>
            <b>Snap a quest</b>: the photo you take (shrunk first) and any hint you type go through the same gateway to the same model so it can
            draft a title, room and urgency for you. If you post the quest, the photo is saved as its &ldquo;before&rdquo; picture; if you cancel,
            nothing is kept.
          </li>
          <li>
            <b>Notifications</b>, if you turn them on, are delivered by Apple Push Notification service, Google Firebase Cloud Messaging or your
            browser&apos;s push service. They carry only a short title and line, like &ldquo;Sam gave you a quest: Fix the faucet&rdquo;.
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
