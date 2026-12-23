import type { Metadata } from "next";
import Link from "next/link";
import { LegalShell } from "@/components/LegalShell";
import { DECLINED_DAYS } from "@/lib/housing";

export const metadata: Metadata = { title: "Privacy policy" };

export default function Privacy() {
  return (
    <LegalShell title="Privacy policy" updated="December 23, 2026">
      <p>
        This app is a private tool for one artist house: residents share maintenance work, log work-exchange hours, plan projects and keep track of rent,
        and people can apply to live here. There are no ads, no tracking, no analytics and no selling of data. A host approves every person before they
        can see inside. &ldquo;Hosts&rdquo; below means the house owner, the community leader and admins.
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
          <li>
            Private messages to a manager: what you both write, when, and when each of you last opened the conversation. In the app, only you and the one manager
            you picked can read it. Not other hosts, not other managers.
          </li>
          <li>
            House life, if you use it: your residency-night goals, show &amp; tell notes, links and check-ins; which spot you live in; where you parked and a
            description of your car; and reminders you set, like laundry.
          </li>
          <li>Guests you add to the guest book: their name, dates and any note. Let them know you&apos;ve added them.</li>
          <li>Requests for a mediated conversation: who asked, who it&apos;s with, and your note.</li>
          <li>Which version of the house commandments you agreed to.</li>
          <li>If you use the work timer: when it started and which quest it is for, until you stop it and it becomes a normal hours entry.</li>
          <li>One sign-in cookie that keeps you logged in for up to 60 days.</li>
          <li>
            Copies of pages you&apos;ve opened, kept on your own phone or browser so the app works with no signal. Hours you log offline wait there too,
            until they&apos;re sent. Signing out clears the saved pages.
          </li>
          <li>
            If you turn on notifications: a push address for that phone or browser (issued by your browser&apos;s push service, such as Google, Apple or Mozilla) and
            which alerts you picked. Turning them off, signing out, or deleting your account removes it.
          </li>
        </ul>
      </section>
      <section>
        <h2>If you apply to live here</h2>
        <ul>
          <li>
            <b>What we ask:</b> your name, your art and what you&apos;re working on, the kinds of spot you&apos;d take, when and for how long, your monthly
            income range and where it comes from, whether you can pay the first month and deposit, and the vibe check answers. Optional: a bit about you,
            links, your car, who referred you, and notes. If you came through an invite, we also keep who invited you.
          </li>
          <li>
            <b>What hosts add:</b> a yes, maybe or no on income, art and vibe, private notes, a call time and their decision. You see your stage, your call
            time and any note sent with a decision, not the scores or private notes.
          </li>
          <li><b>Who sees it:</b> only the hosts. A private message you send goes only to the host you pick. Your answers are never sent to the AI. People decide, not software.</li>
          <li>
            <b>If you&apos;re approved:</b> you become a resident, and the house sees your name, art, spot and what you wrote about yourself. Your income
            answers, and the hosts&apos; yes or no on them, are deleted at that moment. Your other answers stay on file with your account, but no longer show in the
            app.
          </li>
          <li>
            <b>If you&apos;re declined:</b> your whole application, private messages included, deletes itself {DECLINED_DAYS} days after the decision. You or a host can
            delete it sooner.
          </li>
          <li>
            <b>Taking it back:</b> on the waiting screen, tap <b>Withdraw my application</b>, or <b>Clear it and start over</b> if you were declined. Either one
            deletes everything you sent. To get back to that screen from any phone: <b>Log in → Already applied?</b>, then your
            name and PIN. We never list applicants there.
          </li>
          <li>While you fill in the form, a draft stays in that browser tab so you don&apos;t lose it. Your PIN is never part of it. Closing the tab clears it.</li>
        </ul>
        <p className="mt-3">Already live here and just setting up the app? We ask only for your name, art, spot and move-in date, plus the optional extras.</p>
      </section>
      <section>
        <h2>Rent and deposits</h2>
        <ul>
          <li>
            <b>What we keep:</b> your monthly rent, move-in and move-out dates, and a list of charges, late fees, credits, payments and deposit, with dates,
            how it was paid (like cash or Zelle), and any reference or note.
          </li>
          <li>
            <b>Who sees it:</b> you see only your own. Hosts and anyone the house names as rent keeper see everyone&apos;s and can download it as a
            spreadsheet. It never appears in the activity feed. The listed price of each spot, and who lives in it, is visible to all residents.
          </li>
          <li>
            <b>No money moves through the app.</b> It only records what was paid. We never ask for card or bank account numbers, so please don&apos;t type them
            into notes.
          </li>
        </ul>
      </section>
      <section>
        <h2>What we don&apos;t collect</h2>
        <ul>
          <li>We don&apos;t ask for your email, phone number, contacts or location.</li>
          <li>
            The camera and photo library are used only when you tap to add a quest photo, snap a quest or scan a room tag. Only the photo you pick is
            uploaded; room-tag scans are read on your phone and never leave it.
          </li>
          <li>
            The microphone is used only while you hold the Oracle button to talk. Your browser turns speech into text, usually with its maker&apos;s own
            speech service (Google or Apple). We receive only that text, the same as a typed command, and never any audio.
          </li>
          <li>
            Invite links and QR codes carry only the first name of whoever made them and a signed ticket that expires (1 or 7 days). An admin can cancel them
            at any time.
          </li>
          <li>No advertising identifiers, no third-party analytics or crash trackers, no cross-app tracking.</li>
          <li>Avatars are drawn on our own server from a random seed; no avatar service ever sees your name.</li>
        </ul>
      </section>
      <section>
        <h2>Who processes it</h2>
        <ul>
          <li><b>Vercel</b> hosts the app. <b>Supabase</b> hosts the database in the eastern United States, encrypted at rest. Like any web host, they see
            the IP address your phone or browser connects from. We don&apos;t store it.</li>
          <li>
            <b>The Oracle (AI commands)</b>: what you type or say to the Oracle, plus a snapshot of the house (resident names and handles, this week&apos;s
            hours, project names, and open quests with who&apos;s on them and when they&apos;re due), is sent through the Vercel AI Gateway to an AI model
            (Google Gemini) to work out what you meant. Start a command with <b>/</b> and it stays on our own server instead. Rent, applications, chat,
            private messages and mediation requests are not in the snapshot. We don&apos;t store the command text; only what it creates, like a new quest, is saved.
          </li>
          <li>
            <b>Snap a quest</b>: the photo you take (shrunk first) and any hint you type go through the same gateway to the same model so it can
            draft a title, room and urgency for you. If you post the quest, the photo is saved as its &ldquo;before&rdquo; picture; if you cancel,
            nothing is kept.
          </li>
          <li>
            <b>Notifications</b>, if you turn them on, are delivered by your browser&apos;s push service, such as Google, Apple or Mozilla. They carry only a short title and line, like &ldquo;Sam gave you a quest: Fix the faucet&rdquo;.
            Some include private details: rent alerts show the amount, and hosts&apos; alerts show a new applicant&apos;s first name and art, or the
            first names of the people in a mediation request. An alert for a private message says who wrote, never what. Income is never in an alert.
          </li>
        </ul>
      </section>
      <section>
        <h2>Who can see it</h2>
        <ul>
          <li>
            <b>Anyone with the app&apos;s link:</b> the sign-in screen shows residents&apos; first names and avatars, and the apply page shows which kinds of spot
            are open and their prices. Applicants are never listed.
          </li>
          <li>
            <b>All residents:</b> profiles, who lives in which spot, quests, hours, projects, perks and votes, chat, goals, the guest book, parking and the activity
            feed. Any resident can download the hours as a spreadsheet for the work-exchange agreement.
          </li>
          <li>
            <b>Hosts only:</b> applications and mediation requests. A host can&apos;t see a mediation request that names them; if another host sets a time,
            both people are told when and with whom. Hosts can also change roles, reset a forgotten PIN and deactivate residents.
          </li>
          <li><b>Hosts and rent keepers only:</b> other people&apos;s rent and deposits.</li>
          <li>
            <b>You and one manager only:</b> a private message. Residents can write to anyone with a house role, applicants only to hosts, whose names, pictures and
            roles they can see. If that person stops being a manager, they can no longer open messages people sent them.
          </li>
          <li>
            <b>Whoever runs the app&apos;s servers</b> could technically reach the database, private messages included, because messages aren&apos;t end-to-end
            encrypted. Don&apos;t send passwords or card numbers.
          </li>
        </ul>
      </section>
      <section>
        <h2>Keeping and deleting it</h2>
        <p>
          Declined applications are deleted after {DECLINED_DAYS} days, and income answers as soon as someone is approved. Everything else stays until you or a host
          delete it. You can take back any chat or private message you wrote: tap it, then Delete. You can delete your account at any time inside the app:{" "}
          <b>Menu → Delete my account</b> (or the bottom of your own character page). If a host has deactivated your account, ask them to turn it back on so you
          can delete it.
        </p>
        <p className="mt-3">
          <b>Deleting your account permanently removes</b> your profile, application, rent and deposit records, hours, photos, comments, chat messages, private conversations (for both sides), kudos given
          and received, goals, guests you hosted, parking, reminders, mediation requests you made and your activity lines. If you may need your rent history, ask a
          host for a copy first.
        </p>
        <p className="mt-3">
          <b>What stays:</b> quests, projects and perk ideas you made (without your account attached), things other people wrote that mention you, and spreadsheets a
          host or resident already downloaded. Removing a guest from the guest book leaves the line about their visit in the activity feed. If you are the last
          active resident, the whole house is deleted, including any applications.
        </p>
      </section>
      <section>
        <h2>Children</h2>
        <p>The app is meant for adults who live in or apply to a shared house. It is not directed at children under 13.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Questions or requests about your data: <Link href="/messages">send a manager a private message</Link> in the app. You pick who gets it. Applying? Use{" "}
          <b>Message a manager</b> on your waiting screen. If you can&apos;t sign in, ask any host in person. See also the <Link href="/support">support page</Link>. If this policy changes, the date above changes.
        </p>
      </section>
    </LegalShell>
  );
}
