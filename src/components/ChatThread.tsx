"use client";
import { needsCoolCheck } from "@/lib/commandments";
import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { ArrowDown, Camera, Loader2, SendHorizontal, Trash2, X } from "lucide-react";
import { deleteChat, markChatSeen, sendChat } from "@/app/chat-actions";
import { Avatar } from "./Avatar";
import { shrink } from "./QuestPhotos";
import { haptic } from "@/lib/native";
import type { ChatMessage } from "@/lib/chat";

export type ChatPerson = { id: string; name: string; handle: string; avatar_style: string; avatar_seed: string; avatar_bg: string };
type Local = ChatMessage & { pending?: boolean; failed?: boolean; localPhoto?: string; retry?: FormData };

const mountedStore = { subscribe: () => () => {}, get: () => true, server: () => false };
const useMounted = () => useSyncExternalStore(mountedStore.subscribe, mountedStore.get, mountedStore.server);

const dayLabel = (d: Date) => {
  const today = new Date();
  const y = new Date(today); y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
};
const clock = (d: Date) => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** Body text with @mentions highlighted and https links clickable. */
function RichText({ text, handles, mine }: { text: string; handles: Set<string>; mine: boolean }) {
  const parts = text.split(/(@[a-z0-9][a-z0-9-]*|https:\/\/[^\s<>"]+)/gi);
  return (
    <>
      {parts.map((p, i) => {
        if (/^@/.test(p) && handles.has(p.slice(1).toLowerCase()))
          return <span key={i} className={`rounded px-0.5 font-bold ${mine ? "bg-ink/15" : "bg-pink/15 text-pink"}`}>{p}</span>;
        if (/^https:\/\//i.test(p))
          return <a key={i} href={p} target="_blank" rel="noopener noreferrer" className="break-all underline underline-offset-2">{p}</a>;
        return <Fragment key={i}>{p}</Fragment>;
      })}
    </>
  );
}

export function ChatThread({
  questId,
  meId,
  people,
  initial,
  canModerate,
  full = false,
}: {
  questId: string | null;
  meId: string;
  people: ChatPerson[];
  initial: ChatMessage[];
  canModerate: boolean;
  full?: boolean;
}) {
  const mounted = useMounted();
  const byId = useMemo(() => new Map(people.map((p) => [p.id, p])), [people]);
  const handles = useMemo(() => new Set(people.map((p) => p.handle.toLowerCase())), [people]);
  const [local, setLocal] = useState<Local[]>([]);
  const [text, setText] = useState("");
  const [cool, setCool] = useState<string | null>(null);
  const [photo, setPhoto] = useState<{ file: File; w: number; h: number; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [mention, setMention] = useState<string | null>(null);
  const [newBelow, setNewBelow] = useState(false);
  const [busyPhoto, startPhoto] = useTransition();
  const box = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Server copy wins; anything of ours it doesn't have yet stays on screen.
  const serverIds = useMemo(() => new Set(initial.map((m) => m.id)), [initial]);
  const messages: Local[] = useMemo(() => [...initial, ...local.filter((m) => !serverIds.has(m.id))], [initial, local, serverIds]);

  const nearBottom = () => {
    if (full) return window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 220;
    const el = listRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
  };
  const toBottom = (smooth = true) => {
    if (full) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: smooth ? "smooth" : "instant" });
    else listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: smooth ? "smooth" : "instant" });
    setNewBelow(false);
  };

  useEffect(() => {
    const id = requestAnimationFrame(() => toBottom(false));
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const count = messages.length;
  const lastMine = messages[count - 1]?.author_id === meId;
  useEffect(() => {
    if (!count) return;
    const follow = lastMine || nearBottom();
    requestAnimationFrame(() => (follow ? toBottom() : setNewBelow(true)));
    if (!questId) void markChatSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const suggestions = useMemo(() => {
    if (mention === null) return [];
    const q = mention.toLowerCase();
    return people.filter((p) => p.id !== meId && (p.handle.toLowerCase().startsWith(q) || p.name.toLowerCase().startsWith(q))).slice(0, 5);
  }, [mention, people, meId]);

  const onType = (v: string) => {
    setText(v);
    const caret = box.current?.selectionStart ?? v.length;
    const m = v.slice(0, caret).match(/(?:^|\s)@([a-z0-9-]{0,40})$/i);
    setMention(m ? m[1] : null);
  };
  const insertMention = (handle: string) => {
    const el = box.current;
    const caret = el?.selectionStart ?? text.length;
    const before = text.slice(0, caret).replace(/@([a-z0-9-]{0,40})$/i, `@${handle} `);
    const next = before + text.slice(caret);
    setText(next);
    setMention(null);
    haptic();
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(before.length, before.length);
    });
  };

  const pickPhoto = (file?: File) => {
    if (!file) return;
    startPhoto(async () => {
      try {
        const s = await shrink(file);
        setPhoto({ ...s, url: URL.createObjectURL(s.file) });
      } catch {
        setError("Couldn't read that photo. Try another.");
      }
    });
  };

  const deliver = async (tempId: string, fd: FormData) => {
    const r = await sendChat(fd).catch(() => ({ error: "You're offline — tap to retry." }) as { error: string });
    if ("message" in r && r.message) {
      const real = r.message;
      setLocal((l) => l.map((m) => (m.id === tempId ? { ...real, localPhoto: m.localPhoto } : m)));
      haptic("success");
    } else {
      setLocal((l) => l.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true, retry: fd } : m)));
      setError(r.error ?? "Couldn't send.");
    }
  };

  const send = () => {
    const body = text.trim();
    if (!body && !photo) return;
    // Be Cool Policy: a gentle pause before something that may land hard. Sending as-is stays one tap away.
    if (needsCoolCheck(body) && cool !== body) {
      setCool(body);
      haptic("heavy");
      return;
    }
    setCool(null);
    const fd = new FormData();
    if (questId) fd.set("quest_id", questId);
    fd.set("body", body);
    if (photo) {
      fd.set("photo", photo.file);
      fd.set("width", String(photo.w));
      fd.set("height", String(photo.h));
    }
    const tempId = `tmp-${Date.now()}`;
    setLocal((l) => [
      ...l,
      { id: tempId, quest_id: questId, author_id: meId, body, mentions: [], photo: photo ? { w: photo.w, h: photo.h } : null, created_at: new Date().toISOString(), pending: true, localPhoto: photo?.url },
    ]);
    setText("");
    setPhoto(null);
    setMention(null);
    setError(null);
    haptic();
    void deliver(tempId, fd);
  };

  const retry = (m: Local) => {
    if (!m.retry) return;
    setLocal((l) => l.map((x) => (x.id === m.id ? { ...x, pending: true, failed: false } : x)));
    void deliver(m.id, m.retry);
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this message?")) return;
    setLocal((l) => l.filter((m) => m.id !== id));
    setPicked(null);
    await deleteChat(id);
  };

  const rows = messages.map((m, i) => {
    const prev = messages[i - 1];
    const d = new Date(m.created_at);
    const newDay = mounted && (!prev || new Date(prev.created_at).toDateString() !== d.toDateString());
    const grouped = !!prev && prev.author_id === m.author_id && !newDay && d.getTime() - new Date(prev.created_at).getTime() < 5 * 60_000;
    return { m, d, newDay, grouped };
  });

  return (
    <div className={full ? "pb-40 md:pb-4" : ""}>
      <div
        ref={listRef}
        role="log"
        aria-live="polite"
        aria-label={questId ? "Quest chat" : "House chat"}
        className={full ? "space-y-0.5" : "max-h-[26rem] space-y-0.5 overflow-y-auto overscroll-contain pr-1"}
      >
        {!messages.length && (
          <p className="py-8 text-center text-sm text-muted">{questId ? "No messages yet. Ask a question or post a progress photo." : "Say hi to the house 👋 Use @name to ping someone."}</p>
        )}
        {rows.map(({ m, d, newDay, grouped }) => {
          const mine = m.author_id === meId;
          const who = m.author_id ? byId.get(m.author_id) : undefined;
          const canDelete = !m.pending && !m.id.startsWith("tmp-") && (mine || canModerate);
          return (
            <Fragment key={m.id}>
              {newDay && (
                <div className="sticky top-[calc(env(safe-area-inset-top)+.25rem)] z-10 flex justify-center py-2">
                  <span className="pixel rounded-[3px] border border-text/40 bg-panel px-2 py-0.5 text-[10px] text-muted">{dayLabel(d)}</span>
                </div>
              )}
              <div className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""} ${grouped ? "mt-0.5" : "mt-3"}`}>
                {!mine && <div className="w-8 shrink-0">{!grouped && who && <Avatar r={who} size={32} />}</div>}
                <div className={`flex max-w-[80%] flex-col ${mine ? "items-end" : "items-start"}`}>
                  {!mine && !grouped && <span className="mb-0.5 px-1 text-[11px] font-semibold text-muted">{who?.name.split(" ")[0] ?? "Former resident"}</span>}
                  <button
                    type="button"
                    onClick={() => (m.failed ? retry(m) : canDelete && setPicked(picked === m.id ? null : m.id))}
                    className={`chat-bubble overflow-hidden text-left text-[15px] leading-snug [overflow-wrap:anywhere] ${
                      mine ? "rounded-md rounded-br-[2px] border-[1.5px] border-text bg-lime text-on-accent shadow-[2px_2px_0_var(--text)]" : "rounded-md rounded-bl-[2px] border-[1.5px] border-text/70 bg-panel shadow-[2px_2px_0_color-mix(in_oklab,var(--cyan)_45%,transparent)]"
                    } ${m.pending ? "opacity-60" : ""} ${m.failed ? "ring-2 ring-red" : ""}`}
                  >
                    {m.photo && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={m.localPhoto ?? `/api/chat-photo/${m.id}`}
                        alt="Photo"
                        loading="lazy"
                        className="block max-h-80 w-full object-cover"
                        style={m.photo.w && m.photo.h ? { aspectRatio: `${m.photo.w} / ${m.photo.h}` } : undefined}
                      />
                    )}
                    {m.body && (
                      <span className="block whitespace-pre-wrap px-3 py-2">
                        <RichText text={m.body} handles={handles} mine={mine} />
                      </span>
                    )}
                  </button>
                  <span className="mt-0.5 px-1 text-[10px] text-muted" suppressHydrationWarning>
                    {m.failed ? "Not sent · tap to retry" : m.pending ? "Sending…" : mounted ? clock(d) : ""}
                  </span>
                  {picked === m.id && (
                    <button onClick={() => remove(m.id)} className="btn btn-ghost btn-sm mt-1 text-red">
                      <Trash2 size={14} /> Delete
                    </button>
                  )}
                </div>
              </div>
            </Fragment>
          );
        })}
        <div ref={endRef} />
      </div>

      {newBelow && (
        <button
          onClick={() => toBottom()}
          className={`btn btn-primary btn-sm z-30 shadow-lg ${full ? "chat-jump kb-lift fixed bottom-[calc(max(.6rem,env(safe-area-inset-bottom))+9.5rem)] left-1/2 -translate-x-1/2 md:bottom-28" : "sticky bottom-2 mx-auto mt-2 flex"}`}
        >
          <ArrowDown size={14} /> New messages
        </button>
      )}

      <form
        data-kb-composer={full ? "" : undefined}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className={
          full
            ? "chat-composer kb-lift fixed bottom-[calc(max(.6rem,env(safe-area-inset-bottom))+4.9rem)] left-[max(.75rem,env(safe-area-inset-left))] right-[max(.75rem,env(safe-area-inset-right))] z-30 mx-auto max-w-lg short:bottom-[calc(max(.4rem,env(safe-area-inset-bottom))+3.4rem)] md:sticky md:inset-x-auto md:bottom-4 md:mt-4"
            : "mt-3"
        }
      >
        {suggestions.length > 0 && (
          <ul role="listbox" aria-label="Mention someone" className="card mb-2 overflow-hidden bg-panel p-1 shadow-xl">
            {suggestions.map((p) => (
              <li key={p.id}>
                <button type="button" role="option" aria-selected={false} onClick={() => insertMention(p.handle)} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm active:bg-text/10 hover:bg-text/5">
                  <Avatar r={p} size={28} /> <span className="font-semibold">{p.name}</span> <span className="text-muted">@{p.handle}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {photo && (
          <div className="card mb-2 flex items-center gap-3 bg-panel p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt="Photo to send" className="h-14 w-14 rounded-lg object-cover" />
            <span className="flex-1 text-xs text-muted">Photo ready</span>
            <button type="button" onClick={() => setPhoto(null)} className="btn btn-ghost btn-sm" aria-label="Remove photo"><X size={16} /></button>
          </div>
        )}
        {error && <p role="alert" className="mb-1 px-2 text-xs text-red">{error}</p>}
        {cool && cool === text.trim() && (
          <div role="alert" className="card mb-2 border-amber/50 bg-panel p-3 text-sm">
            <p className="font-semibold">😎 Be Cool check</p>
            <p className="mt-0.5 text-muted">This might land hard. Try: what happened, how it felt, what you need, and a clear ask.</p>
            <div className="mt-2 flex gap-2">
              <button type="button" className="btn btn-sm btn-primary" onClick={() => { setCool(null); box.current?.focus(); }}>Rewrite it</button>
              <button type="button" className="btn btn-sm" onClick={send}>Send anyway</button>
              <a className="btn btn-sm btn-ghost" href="/how#cool">NVC tips</a>
            </div>
          </div>
        )}
        <div className="flex items-end gap-2 rounded-md border-[1.5px] border-text/80 bg-panel p-1.5 shadow-[3px_3px_0_color-mix(in_oklab,var(--lime)_35%,transparent)]">
          <button type="button" onClick={() => fileRef.current?.click()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted active:scale-90" aria-label="Add a photo">
            {busyPhoto ? <Loader2 size={20} className="animate-spin" /> : <Camera size={20} />}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => { pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <label htmlFor={`chat-${questId ?? "house"}`} className="sr-only">Message</label>
          <textarea
            ref={box}
            id={`chat-${questId ?? "house"}`}
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                send();
              }
              if (e.key === "Escape") setMention(null);
            }}
            rows={1}
            maxLength={2000}
            enterKeyHint="send"
            placeholder={questId ? "Message this quest… (@ to ping)" : "Message the house… (@ to ping)"}
            className="chat-input max-h-36 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[15px] outline-none placeholder:text-muted"
          />
          <button
            type="submit"
            disabled={!text.trim() && !photo}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-md border-[1.5px] border-text bg-lime text-on-accent shadow-[2px_2px_0_var(--text)] transition-transform duration-75 active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:opacity-40"
            aria-label="Send"
          >
            <SendHorizontal size={18} />
          </button>
        </div>
      </form>
    </div>
  );
}
