import Link from "next/link";
import { Lock } from "lucide-react";
import { getManagers, getMessages, getThread, getThreads, findThreadWith, roleLabel, type Contact, type Messenger, type PrivateMessage } from "@/lib/messages";
import { timeAgo } from "@/lib/game";
import { Avatar } from "./Avatar";
import { PrivateThread } from "./PrivateThread";
import { BackLink } from "./Zine";

const first = (c: Pick<Contact, "name">) => c.name.split(" ")[0];
const subtitle = (c: Contact) => (c.status === "pending" ? "Applying" : c.status === "declined" ? "Declined application" : roleLabel(c) || "Resident");

/** House chat | Private: the two halves of the Chat tab. */
export function ChatTabs({ on, unread = 0 }: { on: "house" | "private"; unread?: number }) {
  const tab = (active: boolean) =>
    `flex items-center justify-center gap-2 rounded-md border-[1.5px] py-2.5 text-sm font-bold ${active ? "border-text bg-lime text-on-accent shadow-[2px_2px_0_var(--text)]" : "border-text/40 bg-panel text-muted"}`;
  return (
    <nav aria-label="Chat" className="mb-4 grid grid-cols-2 gap-2">
      <Link href="/chat" prefetch aria-current={on === "house" ? "page" : undefined} className={tab(on === "house")}>The house</Link>
      <Link href="/messages" prefetch aria-current={on === "private" ? "page" : undefined} className={tab(on === "private")}>
        <Lock size={14} aria-hidden /> Private
        {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-pink px-1 text-[10px] font-bold leading-5 text-on-accent" aria-label={`${unread} new`}>{unread}</span>}
      </Link>
    </nav>
  );
}

/** Conversations you have, then the managers you can write to. `base` is /messages, or /welcome/messages for applicants. */
export async function MessageHome({ me, base }: { me: Messenger; base: string }) {
  const [threads, managers] = await Promise.all([getThreads(me), getManagers(me)]);
  const talking = new Set(threads.map((t) => t.other.id));
  const rest = managers.filter((m) => !talking.has(m.id));
  return (
    <div className="space-y-6">
      {threads.length > 0 && (
        <section>
          <h2 className="pixel border-b-[1.5px] border-text/80 pb-1 text-[10.5px]">Conversations</h2>
          <ul className="mt-3 space-y-2.5">
            {threads.map((t) => (
              <li key={t.id}>
                <Link href={`${base}/${t.id}`} className={`tile flex items-center gap-3 p-3 ${t.unread ? "on" : ""}`}>
                  <Avatar r={t.other} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{t.other.name}</span>
                    <span className="block truncate text-xs text-muted">{subtitle(t.other)} · {timeAgo(t.lastAt)}</span>
                  </span>
                  {t.unread && <span className="stamp text-pink">New</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {rest.length > 0 && (
        <section>
          <h2 className="pixel border-b-[1.5px] border-text/80 pb-1 text-[10.5px]">Write to a manager</h2>
          <p className="mt-2 text-sm text-muted">Pick one person. Only they can read it and reply.</p>
          <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {rest.map((m) => (
              <li key={m.id}>
                <Link href={`${base}/${m.handle}`} className="tile flex items-center gap-3 p-3">
                  <Avatar r={m} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{m.name}</span>
                    <span className="block text-xs text-muted">{roleLabel(m)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {!threads.length && !rest.length && (
        <p className="card p-5 text-sm text-muted">{me.manager ? "No messages yet. When someone writes to you, it shows up here." : "The house has no managers to write to yet."}</p>
      )}
      {me.manager && threads.length === 0 && rest.length > 0 && <p className="text-xs text-muted">You&apos;re a manager too: when someone writes to you, it shows up here.</p>}
    </div>
  );
}

type Opened = { thread: Awaited<ReturnType<typeof getThread>>; other: Contact; messages: PrivateMessage[] };

/** What a /messages/[key] link points at: a conversation (id) or a manager to start one with (handle). */
export async function resolveThread(me: Messenger, key: string): Promise<Opened | { redirect: string } | null> {
  const isId = /^[0-9a-f-]{36}$/i.test(key);
  const thread = isId ? await getThread(me, key) : null;
  if (thread) return { thread, other: thread.other, messages: await getMessages(thread.id) };
  if (isId) return null;
  const manager = (await getManagers(me)).find((m) => m.handle === key);
  if (!manager) return null;
  const existing = await findThreadWith(me, manager);
  return existing ? { redirect: existing } : { thread: null, other: manager, messages: [] };
}

export function ThreadScreen({ me, base, thread, other, messages, dock }: Opened & { me: Messenger; base: string; dock: boolean }) {
  return (
    <div>
      <BackLink href={base}>Messages</BackLink>
      <header className="mb-4 mt-2 flex items-center gap-3 border-b-[1.5px] border-text pb-3">
        <Avatar r={other} size={48} />
        <div className="min-w-0 flex-1">
          <h1 className="marker truncate text-2xl leading-tight">{other.name}</h1>
          <p className="truncate text-xs text-muted">{subtitle(other)}</p>
        </div>
      </header>
      <p className="mb-2 flex items-start gap-2 text-xs text-muted"><Lock size={13} className="mt-0.5 shrink-0" aria-hidden /> Only you and {first(other)} can read this in the app.</p>
      <PrivateThread key={thread?.id ?? other.handle} threadId={thread?.id ?? null} to={other.handle} otherName={first(other)} meId={me.id} base={base} initial={messages} closed={thread?.closed ?? null} dock={dock} />
    </div>
  );
}
