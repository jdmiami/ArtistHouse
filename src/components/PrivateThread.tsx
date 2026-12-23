"use client";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal, Trash2 } from "lucide-react";
import { deletePrivate, markPrivateSeen, sendPrivate } from "@/app/message-actions";
import { haptic } from "@/lib/native";
import type { PrivateMessage } from "@/lib/messages";

type Local = PrivateMessage & { pending?: boolean; failed?: boolean };

const mountedStore = { subscribe: () => () => {}, get: () => true, server: () => false };
const useMounted = () => useSyncExternalStore(mountedStore.subscribe, mountedStore.get, mountedStore.server);
const when = (d: Date) => {
  const time = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString() ? time : `${d.toLocaleDateString([], { month: "short", day: "numeric" })}, ${time}`;
};

/** One private conversation: text only, two people. */
export function PrivateThread({
  threadId,
  to,
  otherName,
  meId,
  base,
  initial,
  closed,
  dock,
}: {
  threadId: string | null;
  to: string;
  otherName: string;
  meId: string;
  base: string;
  initial: PrivateMessage[];
  closed: string | null;
  dock: boolean;
}) {
  const router = useRouter();
  const mounted = useMounted();
  const [local, setLocal] = useState<Local[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);
  const opened = useRef(threadId);
  const sends = useRef(0);

  const messages: Local[] = useMemo(() => {
    const known = new Set(initial.map((m) => m.id));
    return [...initial, ...local.filter((m) => !known.has(m.id))].filter((m) => !gone.includes(m.id));
  }, [initial, local, gone]);

  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    if (lastId) requestAnimationFrame(() => window.scrollTo({ top: document.documentElement.scrollHeight }));
  }, [lastId]);

  // Reading it clears the "new" mark, up to the last message actually on screen.
  const lastTheirs = [...initial].reverse().find((m) => m.author_id !== meId)?.id;
  useEffect(() => {
    if (!threadId || !lastTheirs) return;
    const mark = () => document.visibilityState === "visible" && void markPrivateSeen(threadId, lastTheirs).catch(() => {});
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [threadId, lastTheirs]);

  const deliver = async (temp: string, body: string) => {
    const r = await sendPrivate(opened.current ? { thread: opened.current } : { to }, body).catch(() => ({ error: "You're offline. Tap the message to try again." }) as { error: string });
    if ("message" in r && r.message && r.thread) {
      const sent = r.message;
      setLocal((l) => l.map((m) => (m.id === temp ? sent : m)));
      haptic("success");
      if (!opened.current) {
        opened.current = r.thread;
        router.replace(`${base}/${r.thread}`);
      }
    } else {
      setLocal((l) => l.map((m) => (m.id === temp ? { ...m, pending: false, failed: true } : m)));
      setError(r.error ?? "Couldn't send. Tap the message to try again.");
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body) return;
    const temp = `tmp-${++sends.current}`;
    setLocal((l) => [...l, { id: temp, author_id: meId, body, created_at: new Date().toISOString(), pending: true }]);
    setText("");
    setError(null);
    haptic();
    void deliver(temp, body);
  };

  const tap = (m: Local) => {
    if (m.failed) {
      setError(null);
      setLocal((l) => l.map((x) => (x.id === m.id ? { ...x, pending: true, failed: false } : x)));
      void deliver(m.id, m.body);
    } else if (m.author_id === meId && !m.pending) setPicked(picked === m.id ? null : m.id);
  };

  const remove = async (id: string) => {
    if (!confirm(`Delete this message for you and ${otherName}?`)) return;
    setGone((g) => [...g, id]);
    setPicked(null);
    try {
      await deletePrivate(id);
    } catch {
      setGone((g) => g.filter((x) => x !== id));
      setError("Couldn't delete it. Try again when you're online.");
    }
  };

  return (
    <div className={dock ? "pb-32 md:pb-4" : "pb-4"}>
      <div role="log" aria-live="polite" aria-label={`Conversation with ${otherName}`} className="space-y-2.5">
        {!messages.length && !closed && <p className="py-8 text-center text-sm text-muted">Write to {otherName}. They&apos;ll get an alert that you wrote, without what it says.</p>}
        {messages.map((m) => {
          const mine = m.author_id === meId;
          return (
            <Fragment key={m.id}>
              <div className={`flex flex-col ${mine ? "items-end" : "items-start"}`}>
                <button
                  type="button"
                  onClick={() => tap(m)}
                  className={`max-w-[82%] whitespace-pre-wrap border-[1.5px] px-3 py-2 text-left text-[15px] leading-snug [overflow-wrap:anywhere] ${
                    mine ? "rounded-md rounded-br-[2px] border-text bg-lime text-on-accent shadow-[2px_2px_0_var(--text)]" : "cursor-text select-text rounded-md rounded-bl-[2px] border-text/70 bg-panel shadow-[2px_2px_0_color-mix(in_oklab,var(--cyan)_45%,transparent)]"
                  } ${m.pending ? "opacity-60" : ""} ${m.failed ? "ring-2 ring-red" : ""}`}
                >
                  {m.body}
                </button>
                <span className="mt-0.5 px-1 text-[10px] text-muted" suppressHydrationWarning>
                  {m.failed ? "Not sent · tap to retry" : m.pending ? "Sending…" : mounted ? when(new Date(m.created_at)) : ""}
                </span>
                {picked === m.id && (
                  <button type="button" onClick={() => remove(m.id)} className="btn btn-ghost btn-sm mt-1 text-red"><Trash2 size={14} /> Delete</button>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>

      {closed ? (
        <p role="status" className="tile mt-6 p-3 text-sm">{closed}</p>
      ) : (
        <form
          data-kb-composer
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
          className={
            dock
              ? "chat-composer kb-lift fixed bottom-[calc(max(.6rem,env(safe-area-inset-bottom))+4.9rem)] left-[max(.75rem,env(safe-area-inset-left))] right-[max(.75rem,env(safe-area-inset-right))] z-30 mx-auto max-w-lg short:bottom-[calc(max(.4rem,env(safe-area-inset-bottom))+3.4rem)] md:sticky md:inset-x-auto md:bottom-4 md:mt-4 md:max-w-none"
              : "kb-lift sticky bottom-[max(.75rem,env(safe-area-inset-bottom))] z-30 mt-4"
          }
        >
          {error && <p role="alert" className="card mb-2 bg-panel px-3 py-2 text-xs text-red">{error}</p>}
          <div className="flex items-end gap-2 rounded-md border-[1.5px] border-text/80 bg-panel p-1.5 shadow-[3px_3px_0_color-mix(in_oklab,var(--lime)_35%,transparent)]">
            <label htmlFor="private-message" className="sr-only">Message to {otherName}</label>
            <textarea
              id="private-message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={2000}
              enterKeyHint="send"
              placeholder={`Message ${otherName}…`}
              className="chat-input max-h-36 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={!text.trim()}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-md border-[1.5px] border-text bg-lime text-on-accent shadow-[2px_2px_0_var(--text)] transition-transform duration-75 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
              aria-label="Send"
            >
              <SendHorizontal size={18} />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
