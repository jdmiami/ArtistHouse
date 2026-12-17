"use client";
import { isNativeApp, plugin } from "./native";

type Handle = { remove: () => Promise<void> | void };
type NativeSpeech = {
  available: () => Promise<{ available: boolean }>;
  checkPermissions: () => Promise<{ speechRecognition: string }>;
  requestPermissions: () => Promise<{ speechRecognition: string }>;
  start: (o: { language?: string; maxResults?: number; partialResults?: boolean; popup?: boolean }) => Promise<{ matches?: string[] } | void>;
  stop: () => Promise<void>;
  addListener: (ev: string, cb: (d: { matches?: string[]; status?: string }) => void) => Promise<Handle>;
};
type WebRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type WebCtor = new () => WebRec;

const webCtor = (): WebCtor | null => {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: WebCtor; webkitSpeechRecognition?: WebCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
};

/** Which speech engine this device has: the phone's own (store apps), the browser's, or none. */
export function voiceKind(): "native" | "web" | null {
  if (isNativeApp()) return plugin("SpeechRecognition") ? "native" : null;
  return webCtor() ? "web" : null;
}

export type Listening = { stop: () => void };
type Callbacks = { onText: (text: string) => void; onEnd: (finalText: string) => void; onError: (message: string) => void };

const lang = () => (typeof navigator !== "undefined" && navigator.language) || "en-US";

/** Starts listening. Text arrives live through onText; onEnd fires once with the last words when it stops. */
export async function listen(cb: Callbacks): Promise<Listening | null> {
  let last = "";
  let ended = false;
  const end = () => {
    if (ended) return;
    ended = true;
    cb.onEnd(last.trim());
  };

  const native = isNativeApp() ? plugin<NativeSpeech>("SpeechRecognition") : null;
  if (native) {
    try {
      if (!(await native.available()).available) {
        cb.onError("Speech recognition isn't available on this phone.");
        return null;
      }
      let perm = (await native.checkPermissions()).speechRecognition;
      if (perm !== "granted") perm = (await native.requestPermissions()).speechRecognition;
      if (perm !== "granted") {
        cb.onError("Allow the microphone and speech recognition for Artist House in Settings to talk to the Oracle.");
        return null;
      }
      const subs = [
        native.addListener("partialResults", (d) => {
          last = d.matches?.[0] ?? last;
          cb.onText(last);
        }),
        native.addListener("listeningState", (d) => {
          if (d.status === "stopped") {
            subs.forEach((s) => s.then((h) => h.remove()).catch(() => {}));
            end();
          }
        }),
      ];
      await native.start({ language: lang(), maxResults: 1, partialResults: true, popup: false });
      return { stop: () => void native.stop().catch(() => {}) };
    } catch {
      cb.onError("Couldn't start listening. Try again.");
      return null;
    }
  }

  const Ctor = webCtor();
  if (!Ctor) {
    cb.onError("Voice isn't supported in this browser. Try Chrome, Safari or the app.");
    return null;
  }
  const rec = new Ctor();
  rec.lang = lang();
  rec.interimResults = true;
  rec.continuous = false;
  rec.onresult = (e) => {
    last = Array.from(e.results, (r) => r[0]?.transcript ?? "").join("");
    cb.onText(last);
  };
  rec.onerror = (e) => {
    if (e.error === "not-allowed" || e.error === "service-not-allowed") cb.onError("Microphone blocked. Allow it for this site in your browser settings.");
    else if (e.error === "no-speech") cb.onError("Didn't hear anything — try again.");
    else if (e.error !== "aborted") cb.onError("Voice stopped. Try again.");
  };
  rec.onend = end;
  try {
    rec.start();
  } catch {
    cb.onError("Couldn't start listening. Try again.");
    return null;
  }
  return { stop: () => rec.stop() };
}
