"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Camera, Mic, Sparkles, X, CornerDownLeft } from "lucide-react";
import { listen as startListening, voiceKind, type Listening } from "@/lib/voice";
import { haptic } from "@/lib/native";
import { openSnap } from "./SnapQuest";
import { searchHouse, type SearchItem } from "@/lib/search";
import { startTimer } from "@/app/timer-actions";
import { openTimerSheet } from "./WorkTimer";

type Result = { ok: boolean; text: string; link?: string };
type Entry = { input: string; results: Result[]; engine?: string };

const EXAMPLES = [
  "Add fix the leaky kitchen faucet, urgent, for whoever is free",
  "I worked 2 hours weeding the garden",
  "What's overdue?",
  "Thanks @maya for fixing the sink",
  "New project Rooftop Garden",
  "Who has the most capacity this week?",
  "Start timer on fixing the gate",
];

export function Oracle({ index = [] }: { index?: SearchItem[] }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<Entry[]>([]);
  const [listening, setListening] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState<string | null>(null);
  const [canVoice, setCanVoice] = useState(false);
  const rec = useRef<Listening | null>(null);
  const wantVoice = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [sel, setSel] = useState(-1);
  const hits = text.trim().length >= 2 && !listening && !busy ? searchHouse(index, text) : [];
  const jump = (href: string) => {
    haptic();
    setOpen(false);
    setText("");
    setSel(-1);
    router.push(href);
  };

  // Home-screen "Ask Oracle" shortcut lands on /?oracle=1.
  useEffect(() => {
    const u = new URL(window.location.href);
    if (u.searchParams.get("oracle") !== "1") return;
    u.searchParams.delete("oracle");
    window.history.replaceState(window.history.state, "", u.pathname + u.search + u.hash);
    const t = setTimeout(() => setOpen(true), 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? "");
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing && !open) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === "Escape") setOpen(false);
    };
    const onOpen = (e: Event) => {
      // Holding the dock's Oracle button opens it already listening.
      if ((e as CustomEvent<{ voice?: boolean }>).detail?.voice) wantVoice.current = true;
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("open-oracle", onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("open-oracle", onOpen);
    };
  }, [open]);

  useEffect(() => {
    // Keyboards cover half a phone: only auto-focus where there's a real pointer.
    if (open && window.matchMedia("(pointer: fine)").matches) setTimeout(() => inputRef.current?.focus(), 30);
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [log]);

  const send = useCallback(
    async (input: string) => {
      const t = input.trim();
      if (!t || busy) return;
      setBusy(true);
      setText("");
      // Timer commands run right here (also by voice): "start timer [on fixing the gate]", "stop timer".
      const timerCmd = t.match(/^(?:\/)?(start|begin|stop|end|finish)\s+(?:a\s+|the\s+|my\s+)?(?:work\s+)?timer\b\s*(?:on|for)?\s*(.*)$/i);
      if (timerCmd) {
        const starting = /start|begin/i.test(timerCmd[1]);
        if (starting) {
          const r = await startTimer(null, timerCmd[2] || null).catch(() => ({ error: "Couldn't reach the house." }));
          setLog((l) => [...l, { input: t, results: [{ ok: !r?.error, text: r?.error ?? `⏱ Timer started${timerCmd[2] ? ` — ${timerCmd[2]}` : ""}. Say “stop timer” when you're done.` }] }]);
          if (!r?.error) haptic("medium");
          router.refresh();
        } else {
          setOpen(false);
          openTimerSheet();
        }
        setBusy(false);
        return;
      }
      try {
        const res = await fetch("/api/oracle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: t }) });
        const data = (await res.json()) as { results: Result[]; engine?: string };
        setLog((l) => [...l, { input: t, results: data.results ?? [], engine: data.engine }]);
        const nav = data.results?.length === 1 && data.results[0].text.startsWith("Opening") ? data.results[0].link : null;
        if (nav) {
          router.push(nav);
          setOpen(false);
        } else router.refresh();
      } catch {
        setLog((l) => [...l, { input: t, results: [{ ok: false, text: "The Oracle is unreachable. Check your connection." }] }]);
      } finally {
        setBusy(false);
      }
    },
    [busy, router],
  );

  useEffect(() => {
    const t = setTimeout(() => setCanVoice(!!voiceKind()), 0);
    return () => clearTimeout(t);
  }, []);

  const stopListening = useCallback(() => {
    rec.current?.stop();
  }, []);

  const listen = useCallback(async () => {
    if (rec.current) return stopListening();
    setVoiceMsg(null);
    setText("");
    haptic("medium");
    const r = await startListening({
      onText: (t) => setText(t),
      onEnd: (said) => {
        rec.current = null;
        setListening(false);
        if (said) void send(said);
      },
      onError: (m) => {
        rec.current = null;
        setListening(false);
        setVoiceMsg(m);
      },
    });
    rec.current = r;
    setListening(!!r);
  }, [send, stopListening]);

  // Opened by a long-press: start listening once the sheet is up.
  useEffect(() => {
    if (!open || !wantVoice.current) return;
    wantVoice.current = false;
    const t = setTimeout(() => void listen(), 250);
    return () => clearTimeout(t);
  }, [open, listen]);

  // Closing the sheet stops the microphone.
  useEffect(() => {
    if (!open && rec.current) stopListening();
  }, [open, stopListening]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="btn btn-pink fixed bottom-6 right-6 z-40 hidden rounded-full px-4 py-3 shadow-[0_0_30px_-4px_var(--pink)] md:inline-flex"
        data-oracle-fab
        aria-label="Open the House Oracle"
      >
        <Sparkles size={18} /> <span>Oracle</span>
        <kbd className="rounded bg-well px-1.5 text-[10px]">⌘K</kbd>
      </button>

      {open && (
        <div className="animate-fade vv-fit fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm md:items-start md:p-4 md:pt-[12vh]" onClick={() => setOpen(false)}>
          <div
            role="dialog"
            aria-label="House Oracle"
            className="card animate-sheet sheet-tall flex w-full max-w-2xl flex-col overflow-hidden rounded-b-none bg-panel md:h-auto md:max-h-[85dvh] md:rounded-b-[18px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mt-2 h-1.5 w-10 shrink-0 rounded-full bg-text/20 md:hidden" aria-hidden />
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Sparkles className="text-pink" size={20} />
              <div className="flex-1">
                <p className="pixel text-xs text-pink">House Oracle</p>
                <p className="text-xs text-muted">Talk to the house. Free AI + offline quick commands (start with “/”).</p>
              </div>
              <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)} aria-label="Close">
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
              {hits.length > 0 && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted">Jump to</p>
                  <ul role="listbox" id="oracle-hits" aria-label="Search results" className="space-y-1">
                    {hits.map((r, i) => (
                      <li key={r.href + r.label}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={i === sel}
                          onClick={() => jump(r.href)}
                          className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-left active:bg-lime/15 aria-selected:border-lime/40 aria-selected:bg-lime/10 md:hover:bg-text/5"
                        >
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-text/5 text-base" aria-hidden>{r.emoji ?? "•"}</span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-semibold">{r.label}</span>
                            {r.sub && <span className="block truncate text-xs text-muted">{r.sub}</span>}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-muted">{r.kind}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-[11px] text-muted">Or press send to ask the Oracle to do it.</p>
                </div>
              )}
              {log.length === 0 && hits.length === 0 && (
                <div className="space-y-2">
                  <p className="text-sm text-muted">Tap one, type, or tap the mic and talk:</p>
                  <div className="grid gap-2 md:flex md:flex-wrap">
                    {EXAMPLES.map((e) => (
                      <button
                        key={e}
                        className="rounded-xl border border-line bg-text/5 px-3 py-3 text-left text-sm active:bg-pink/15 md:rounded-full md:px-3 md:py-1 md:text-xs md:hover:border-pink md:hover:text-pink"
                        onClick={() => send(e)}
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {log.map((e, i) => (
                <div key={i} className="space-y-2">
                  <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-text/10 px-3 py-2 text-sm">{e.input}</div>
                  {e.results.map((r, j) => (
                    <div key={j} className={`w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border px-3 py-2 text-sm ${r.ok ? "border-lime/30 bg-lime/10" : "border-red/40 bg-red/10"}`}>
                      {r.text}
                      {r.link && !r.text.startsWith("Opening") && (
                        <Link href={r.link} onClick={() => setOpen(false)} className="ml-2 text-xs text-cyan underline underline-offset-4">
                          view →
                        </Link>
                      )}
                    </div>
                  ))}
                  {e.engine && <p className="text-[10px] uppercase tracking-wider text-muted">{e.engine === "ai" ? "✦ AI" : "⚡ quick parser"}</p>}
                </div>
              ))}
              {busy && <p className="text-sm text-muted animate-pulse">The Oracle is thinking…</p>}
              {listening && (
                <p role="status" className="flex items-center gap-2 text-sm text-pink">
                  <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-pink opacity-60" /><span className="relative inline-flex h-3 w-3 rounded-full bg-pink" /></span>
                  Listening… speak, then pause. Tap the mic to stop.
                </p>
              )}
              {voiceMsg && <p role="alert" className="text-sm text-amber">{voiceMsg}</p>}
              <div ref={endRef} />
            </div>

            <form
              className="flex items-center gap-2 border-t border-line p-3 pb-[max(.75rem,env(safe-area-inset-bottom))]"
              onSubmit={(e) => {
                e.preventDefault();
                void send(text);
              }}
            >
              <input
                ref={inputRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setSel(-1);
                }}
                onKeyDown={(e) => {
                  if (!hits.length) return;
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel((s) => (s + 1) % hits.length);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel((s) => (s <= 0 ? hits.length - 1 : s - 1));
                  } else if (e.key === "Enter" && sel >= 0) {
                    e.preventDefault();
                    jump(hits[sel].href);
                  }
                }}
                role="combobox"
                aria-expanded={hits.length > 0}
                aria-controls="oracle-hits"
                aria-activedescendant={undefined}
                aria-label="Search the house or tell the Oracle what to do"
                className="input flex-1"
                placeholder="Search, or: add clean the gallery for @sam…"
                enterKeyHint="send"
                autoComplete="off"
                disabled={busy}
              />
              <button type="button" onClick={() => { setOpen(false); openSnap(); }} className="btn" aria-label="Snap a quest with the camera">
                <Camera size={16} />
              </button>
              {canVoice && (
                <button type="button" onClick={() => void listen()} className={`btn ${listening ? "btn-pink animate-pulse" : ""}`} aria-label={listening ? "Stop listening" : "Talk to the Oracle"} aria-pressed={listening}>
                  <Mic size={16} />
                </button>
              )}
              <button type="submit" className="btn btn-primary" disabled={busy || !text.trim()} aria-label="Send">
                <CornerDownLeft size={16} />
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
